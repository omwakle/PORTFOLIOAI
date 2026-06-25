// src/sync/syncEngine.js
// ─── Phase 4: Hardened Sync Engine ───────────────────────────────────────────
//
// Polls customerDetail.csv on an interval, transforms new/updated rows,
// and merges them into customers.csv. Tracks state in .sync-state.json.
//
// Robustness features:
//   - Graceful handling of malformed/partial CSV rows
//   - LLM retry with backoff (1 retry, skip on second failure)
//   - Empty portfolio detection (skip now, retry next cycle)
//   - File locking awareness (read retries on EBUSY/EACCES)
//   - Server restart resilience via persisted state
//   - Structured logging for every sync action

import fs from 'fs'
import path from 'path'
import {
  parseCustomerDetailCSV,
  deduplicateByName,
  getMaxCustomerId,
  getExistingCustomerNames,
  transformCustomerRow,
} from './customerSync.js'

// ─── State ────────────────────────────────────────────────────────────────────

let pollTimer = null
let isRunning = false
let isSyncing = false

const syncStatus = {
  lastPollAt: null,
  lastSyncAt: null,
  totalSynced: 0,
  totalSkipped: 0,
  totalErrors: 0,
  lastError: null,
  customersAdded: [],
  isRunning: false,
  isSyncing: false,
}

let processedRows = {}
let syncStateFilePath = null

// ─── Config ───────────────────────────────────────────────────────────────────

let config = {
  customerDetailPath: null,
  customersCSVPath: null,
  serverBaseUrl: 'http://localhost:3456',
  pollIntervalMs: 30000,
}

// ─── Structured logger ────────────────────────────────────────────────────────

const log = {
  info: (msg, data) => {
    const line = `[Sync] ${msg}`
    if (data) console.log(line, data)
    else console.log(line)
  },
  warn: (msg, data) => {
    const line = `[Sync] ⚠ ${msg}`
    if (data) console.warn(line, data)
    else console.warn(line)
  },
  error: (msg, data) => {
    const line = `[Sync] ✗ ${msg}`
    if (data) console.error(line, data)
    else console.error(line)
  },
  success: (msg, data) => {
    const line = `[Sync] ✓ ${msg}`
    if (data) console.log(line, data)
    else console.log(line)
  },
}

// ─── Safe file reading with retry ─────────────────────────────────────────────
// Handles EBUSY/EACCES when App A is mid-write

function safeReadFile(filePath, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return fs.readFileSync(filePath, 'utf8')
    } catch (err) {
      if (
        (err.code === 'EBUSY' || err.code === 'EACCES' || err.code === 'EPERM') &&
        attempt < maxRetries - 1
      ) {
        log.warn(`File busy (${err.code}), retry ${attempt + 1}/${maxRetries}: ${filePath}`)
        // Synchronous sleep — acceptable here since sync runs in background
        const start = Date.now()
        while (Date.now() - start < 500) { /* busy wait 500ms */ }
        continue
      }
      throw err
    }
  }
}

function safeWriteFile(filePath, content, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      fs.writeFileSync(filePath, content, 'utf8')
      return
    } catch (err) {
      if (
        (err.code === 'EBUSY' || err.code === 'EACCES' || err.code === 'EPERM') &&
        attempt < maxRetries - 1
      ) {
        log.warn(`File busy on write (${err.code}), retry ${attempt + 1}/${maxRetries}: ${filePath}`)
        const start = Date.now()
        while (Date.now() - start < 500) { /* busy wait 500ms */ }
        continue
      }
      throw err
    }
  }
}

// ─── State persistence ────────────────────────────────────────────────────────

function loadSyncState() {
  if (!syncStateFilePath) return
  try {
    if (fs.existsSync(syncStateFilePath)) {
      const content = safeReadFile(syncStateFilePath)
      const state = JSON.parse(content)
      processedRows = state.processedRows || {}
      syncStatus.totalSynced = state.totalSynced || 0
      syncStatus.totalSkipped = state.totalSkipped || 0
      syncStatus.totalErrors = state.totalErrors || 0
      log.info(`Loaded state: ${Object.keys(processedRows).length} previously processed rows`)
    }
  } catch (err) {
    log.warn(`Could not load sync state: ${err.message} — starting fresh`)
    processedRows = {}
  }
}

function saveSyncState() {
  if (!syncStateFilePath) return
  try {
    const state = {
      processedRows,
      totalSynced: syncStatus.totalSynced,
      totalSkipped: syncStatus.totalSkipped,
      totalErrors: syncStatus.totalErrors,
      savedAt: new Date().toISOString(),
    }
    safeWriteFile(syncStateFilePath, JSON.stringify(state, null, 2))
  } catch (err) {
    log.warn(`Could not save sync state: ${err.message}`)
  }
}

// ─── CSV writer for customers.csv ─────────────────────────────────────────────

const CUSTOMERS_CSV_HEADERS = [
  'id', 'full_name', 'age', 'location', 'currency', 'goal', 'horizon',
  'monthly', 'risk', 'emergency_fund', 'total_value', 'last_rebalanced',
  'profile_summary', 'allocation',
]

function escapeCSVField(value) {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

function customerToCSVRow(customer) {
  return CUSTOMERS_CSV_HEADERS.map(h => escapeCSVField(customer[h])).join(',')
}

function readExistingCustomersRaw(csvPath) {
  if (!fs.existsSync(csvPath)) return { headers: null, rows: [] }
  try {
    const content = safeReadFile(csvPath)
    const lines = content.trim().split('\n')
    if (lines.length < 1) return { headers: null, rows: [] }
    return { headers: lines[0], rows: lines.slice(1) }
  } catch (err) {
    log.error(`Could not read customers.csv: ${err.message}`)
    return { headers: null, rows: [] }
  }
}

function mergeCustomerIntoCSV(csvPath, newCustomer) {
  const { headers, rows } = readExistingCustomersRaw(csvPath)
  const newNameLower = newCustomer.full_name.toLowerCase().trim()

  let replaced = false
  const updatedRows = rows.map(line => {
    const firstComma = line.indexOf(',')
    const secondComma = line.indexOf(',', firstComma + 1)
    const existingName = line.substring(firstComma + 1, secondComma)
      .replace(/^"|"$/g, '')
      .toLowerCase().trim()

    if (existingName === newNameLower) {
      replaced = true
      const originalId = parseInt(line.substring(0, firstComma))
      if (!isNaN(originalId)) {
        newCustomer.id = originalId
      }
      return customerToCSVRow(newCustomer)
    }
    return line
  })

  if (!replaced) {
    updatedRows.push(customerToCSVRow(newCustomer))
  }

  const headerLine = headers || CUSTOMERS_CSV_HEADERS.join(',')
  const content = headerLine + '\n' + updatedRows.join('\n') + '\n'
  safeWriteFile(csvPath, content)

  return replaced ? 'updated' : 'added'
}

// ─── Core sync logic ──────────────────────────────────────────────────────────

async function syncOnce() {
  if (isSyncing) {
    log.info('Previous sync still running — skipping this cycle')
    return
  }

  isSyncing = true
  syncStatus.isSyncing = true
  syncStatus.lastPollAt = new Date().toISOString()
  syncStatus.customersAdded = []

  try {
    // 1. Check if source file exists
    if (!fs.existsSync(config.customerDetailPath)) {
      return // Not an error — file might not exist yet
    }

    // 2. Read and parse customerDetail.csv with safe read
    let content
    try {
      content = safeReadFile(config.customerDetailPath)
    } catch (err) {
      log.error(`Cannot read source file: ${err.message}`)
      return
    }

    let allRows
    try {
      allRows = parseCustomerDetailCSV(content)
    } catch (err) {
      log.error(`CSV parse error: ${err.message}`)
      syncStatus.totalErrors++
      syncStatus.lastError = { error: `CSV parse: ${err.message}`, at: new Date().toISOString() }
      return
    }

    if (allRows.length === 0) return

    // 3. Validate rows — filter out obviously malformed ones
    const validRows = allRows.filter(row => {
      if (!row.full_name || !row.full_name.trim()) {
        log.warn('Skipping row with empty full_name')
        return false
      }
      if (!row.timestamp || !row.timestamp.trim()) {
        log.warn(`Skipping row for "${row.full_name}" — no timestamp`)
        return false
      }
      if (!row.profile_summary || !row.profile_summary.trim()) {
        log.warn(`Skipping row for "${row.full_name}" — empty profile_summary`)
        return false
      }
      return true
    })

    if (validRows.length < allRows.length) {
      log.warn(`Filtered out ${allRows.length - validRows.length} malformed row(s)`)
    }

    // 4. Deduplicate (keep latest per name)
    const deduped = deduplicateByName(validRows)

    // 5. Filter to new/changed rows
    const newRows = deduped.filter(row => {
      const key = `${(row.full_name || '').toLowerCase().trim()}|${row.timestamp}`
      return !processedRows[key]
    })

    // 6. Check if any previously-skipped rows now have portfolios
    const skippedKeys = Object.entries(processedRows)
      .filter(([, v]) => v === 'skipped-empty-portfolio')
      .map(([k]) => k)

    const retryRows = deduped.filter(row => {
      const key = `${(row.full_name || '').toLowerCase().trim()}|${row.timestamp}`
      return skippedKeys.includes(key) && row.portfolio && row.portfolio.trim()
    })

    if (retryRows.length > 0) {
      log.info(`Retrying ${retryRows.length} previously-skipped row(s) (portfolio now available)`)
    }

    const rowsToProcess = [...newRows, ...retryRows]
    if (rowsToProcess.length === 0) return

    log.info(`Found ${rowsToProcess.length} row(s) to process`)

    // 7. Get current max ID and existing names
    let nextId
    let existingNames
    try {
      nextId = getMaxCustomerId(config.customersCSVPath) + 1
      existingNames = getExistingCustomerNames(config.customersCSVPath)
    } catch (err) {
      log.error(`Cannot read customers.csv for ID/name lookup: ${err.message}`)
      return
    }

    // 8. Transform each row
    for (const row of rowsToProcess) {
      const key = `${(row.full_name || '').toLowerCase().trim()}|${row.timestamp}`
      const nameLower = (row.full_name || '').toLowerCase().trim()

      try {
        log.info(`Processing: ${row.full_name}`)

        const result = await transformCustomerRow(row, nextId, config.serverBaseUrl)

        if (result.skipped) {
          log.warn(`Skipped ${row.full_name}: ${result.reason}`)

          if (result.reason.includes('portfolio column empty')) {
            processedRows[key] = 'skipped-empty-portfolio'
          } else if (result.reason.includes('LLM failed')) {
            // Mark for retry on next cycle — don't permanently skip
            processedRows[key] = `retry-llm:${new Date().toISOString()}`
            syncStatus.totalErrors++
          } else {
            processedRows[key] = 'skipped'
            syncStatus.totalSkipped++
          }
          continue
        }

        // 9. Write to customers.csv
        const action = mergeCustomerIntoCSV(config.customersCSVPath, result.customer)

        if (action === 'added') {
          existingNames.add(nameLower)
          nextId++
        }

        processedRows[key] = new Date().toISOString()
        syncStatus.totalSynced++
        syncStatus.customersAdded.push(result.customer.full_name)
        syncStatus.lastSyncAt = new Date().toISOString()

        log.success(`${action === 'updated' ? 'Updated' : 'Added'} customer: ${result.customer.full_name} (ID: ${result.customer.id})`)

        const classSummary = result.customer.allocation
          .split('|')
          .map(a => {
            const parts = a.split(':')
            return `${parts[0]}:${parts[1]}%`
          })
          .join(', ')
        log.info(`  Allocation: ${classSummary}`)

      } catch (err) {
        log.error(`Error processing ${row.full_name}: ${err.message}`)
        // Mark for retry — transient errors should be retried
        const existingState = processedRows[key]
        if (existingState && existingState.startsWith('retry-')) {
          // Second failure — skip permanently
          processedRows[key] = `error:${err.message.substring(0, 100)}`
          syncStatus.totalErrors++
          log.error(`  Permanently skipped after 2 failures`)
        } else {
          processedRows[key] = `retry-error:${new Date().toISOString()}`
          log.warn(`  Will retry on next cycle`)
        }
        syncStatus.lastError = { name: row.full_name, error: err.message, at: new Date().toISOString() }
      }
    }

    // 10. Persist state
    saveSyncState()

    if (syncStatus.customersAdded.length > 0) {
      log.success(`Sync complete — ${syncStatus.customersAdded.length} customer(s) synced`)
    }

  } catch (err) {
    log.error(`Sync cycle error: ${err.message}`)
    syncStatus.lastError = { error: err.message, at: new Date().toISOString() }
    syncStatus.totalErrors++
  } finally {
    isSyncing = false
    syncStatus.isSyncing = false
  }
}

// ─── Retry handler ────────────────────────────────────────────────────────────
// On each poll, rows marked retry-* are eligible for reprocessing

function clearRetryableRows() {
  let cleared = 0
  for (const [key, val] of Object.entries(processedRows)) {
    if (typeof val === 'string' && val.startsWith('retry-')) {
      delete processedRows[key]
      cleared++
    }
  }
  if (cleared > 0) {
    log.info(`Cleared ${cleared} retryable row(s) for reprocessing`)
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function startSyncEngine(options = {}) {
  if (isRunning) {
    log.warn('Engine already running')
    return
  }

  config = {
    customerDetailPath: options.customerDetailPath || config.customerDetailPath,
    customersCSVPath: options.customersCSVPath || config.customersCSVPath,
    serverBaseUrl: options.serverBaseUrl || config.serverBaseUrl,
    pollIntervalMs: options.pollIntervalMs || config.pollIntervalMs,
  }

  if (!config.customerDetailPath) {
    log.warn('No CUSTOMER_DETAIL_CSV_PATH configured — sync engine disabled')
    return
  }

  config.customerDetailPath = path.resolve(config.customerDetailPath)
  config.customersCSVPath = path.resolve(config.customersCSVPath)
  syncStateFilePath = path.join(path.dirname(config.customersCSVPath), '.sync-state.json')

  console.log(`[Sync] ─────────────────────────────────────────`)
  console.log(`[Sync] Starting sync engine`)
  console.log(`[Sync]   Source:   ${config.customerDetailPath}`)
  console.log(`[Sync]   Target:   ${config.customersCSVPath}`)
  console.log(`[Sync]   Interval: ${config.pollIntervalMs / 1000}s`)
  console.log(`[Sync]   State:    ${syncStateFilePath}`)

  if (fs.existsSync(config.customerDetailPath)) {
    console.log(`[Sync]   ✓ Source file found`)
  } else {
    console.log(`[Sync]   ⚠ Source file not found — will poll until it appears`)
  }

  console.log(`[Sync] ─────────────────────────────────────────`)

  loadSyncState()

  isRunning = true
  syncStatus.isRunning = true

  // Run first sync immediately
  syncOnce().then(() => {
    pollTimer = setInterval(() => {
      // Clear retryable rows before each poll so they get reprocessed
      clearRetryableRows()
      syncOnce().catch(err => {
        log.error(`Unhandled sync error: ${err.message}`)
      })
    }, config.pollIntervalMs)
  })
}

export function stopSyncEngine() {
  if (!isRunning) return

  log.info('Stopping sync engine')
  isRunning = false
  syncStatus.isRunning = false

  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }

  saveSyncState()
  log.info('Engine stopped')
}

export function getSyncStatus() {
  return { ...syncStatus }
}

export async function triggerSync() {
  if (!isRunning) {
    return { error: 'Sync engine not running' }
  }
  clearRetryableRows()
  await syncOnce()
  return getSyncStatus()
}