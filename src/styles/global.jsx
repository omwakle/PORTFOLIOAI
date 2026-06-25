export const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap'); 
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --teal: #0D9488; --teal-l: #14B8A6; --teal-dim: rgba(13,148,136,0.12);
      --teal-glow: rgba(13,148,136,0.35); --sky: #0EA5E9; --emerald: #10B981;
      --ink: #070C18; --card: rgba(255,255,255,0.04); --card-border: rgba(255,255,255,0.08);
      --text: #E2E8F0; --muted: #64748B; --muted2: #94A3B8;
      --font-display: 'Inter', sans-serif; 
      --font-body: 'Inter', sans-serif; 
    }
    html, body, #root { height: 100%; width: 100%; }
    body {
      background: var(--ink); color: var(--text); font-family: var(--font-body);
      font-size: 15px; line-height: 1.6; overflow: hidden; -webkit-font-smoothing: antialiased;
    }
    .app { width: 100vw; height: 100vh; overflow: hidden; position: relative; }
    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--card-border); border-radius: 4px; }
    .glass { background: var(--card); border: 1px solid var(--card-border); border-radius: 20px; backdrop-filter: blur(16px); }
    .btn {
      font-family: var(--font-body); font-weight: 600; cursor: pointer; border: none; outline: none;
      transition: all 0.2s ease; display: inline-flex; align-items: center; justify-content: center;
      gap: 8px; white-space: nowrap; user-select: none; -webkit-tap-highlight-color: transparent;
    }
    .btn:active { transform: scale(0.96); }
    .btn-primary {
      background: var(--teal); color: white; border-radius: 14px; padding: 16px 28px;
      font-size: 16px; box-shadow: 0 0 24px var(--teal-glow);
    }
    .btn-primary:hover { background: var(--teal-l); box-shadow: 0 0 32px var(--teal-glow); }
    .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }
    .btn-outline {
      background: transparent; color: var(--text); border: 1px solid var(--card-border);
      border-radius: 14px; padding: 16px 28px; font-size: 16px;
    }
    .btn-outline:hover { border-color: var(--teal); color: var(--teal); }
    .btn-ghost {
      background: var(--card); border: 1px solid var(--card-border);
      color: var(--text); border-radius: 12px; padding: 12px 20px; font-size: 14px;
    }
    .chip {
      font-family: var(--font-body); font-size: 13px; font-weight: 500;
      padding: 10px 18px; border-radius: 999px; border: 1px solid var(--card-border);
      background: var(--card); color: var(--muted2); cursor: pointer; transition: all 0.18s ease;
      user-select: none; display: inline-flex; align-items: center; gap: 6px;
    }
    .chip:hover, .chip.active { border-color: var(--teal); color: var(--teal); background: var(--teal-dim); }
    .chip:active { transform: scale(0.95); }
    .chip:disabled { opacity: 0.5; cursor: not-allowed; }
    .screen { position: absolute; inset: 0; }
    .screen-enter { animation: screenIn 0.35s cubic-bezier(0.22,1,0.36,1) forwards; }
    @keyframes screenIn { from { opacity:0; transform: translateY(18px) scale(0.99); } to { opacity:1; transform:none; } }
    .panel-in { animation: panelSlide 0.32s cubic-bezier(0.22,1,0.36,1) forwards; }
    @keyframes panelSlide { from { transform: translateX(100%); opacity:0; } to { transform:none; opacity:1; } }
    .glow { text-shadow: 0 0 28px var(--teal-glow); }
    .dot-bg { background-image: radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px); background-size: 32px 32px; }
    .mesh-bg {
      background:
        radial-gradient(ellipse 80% 60% at 20% 0%, rgba(13,148,136,0.12) 0%, transparent 60%),
        radial-gradient(ellipse 60% 50% at 80% 100%, rgba(14,165,233,0.08) 0%, transparent 60%),
        var(--ink);
    }
    .badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .fade-up { animation: fadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both; }
    @keyframes fadeUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform:none; } }
    .stagger-1 { animation-delay: 0.05s; } .stagger-2 { animation-delay: 0.10s; }
    .stagger-3 { animation-delay: 0.15s; } .stagger-4 { animation-delay: 0.20s; }
    .stagger-5 { animation-delay: 0.25s; } .stagger-6 { animation-delay: 0.30s; }
    .back-btn {
      display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-radius: 12px;
      background: var(--card); border: 1px solid var(--card-border); color: var(--muted2);
      font-family: var(--font-body); font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.18s;
    }
    .back-btn:hover { color: var(--text); border-color: rgba(255,255,255,0.16); }
    .custom-tooltip {
      background: #1E293B; border: 1px solid var(--card-border);
      border-radius: 10px; padding: 10px 14px; font-family: var(--font-body); font-size: 13px;
    }
    input[type=range] {
      -webkit-appearance: none; appearance: none; height: 6px; border-radius: 6px;
      background: rgba(255,255,255,0.08); outline: none; cursor: pointer; flex: 1;
    }
    input[type=range]::-webkit-slider-thumb {
      -webkit-appearance: none; width: 26px; height: 26px; border-radius: 50%;
      background: var(--teal); box-shadow: 0 0 0 4px rgba(13,148,136,0.25); cursor: grab; transition: box-shadow 0.15s;
    }
    input[type=range]:active::-webkit-slider-thumb { cursor: grabbing; box-shadow: 0 0 0 8px rgba(13,148,136,0.25); }
    @keyframes shimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
    .skeleton {
      border-radius: 7px;
      background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%);
      background-size: 400px 100%;
      animation: shimmer 1.4s ease infinite;
    }
    .typing-dot { display:inline-block; width:6px; height:6px; border-radius:50%; background:var(--teal); margin:0 2px; }
    .typing-dot:nth-child(1){animation:typingBounce 1.2s 0.0s ease infinite}
    .typing-dot:nth-child(2){animation:typingBounce 1.2s 0.2s ease infinite}
    .typing-dot:nth-child(3){animation:typingBounce 1.2s 0.4s ease infinite}
    @keyframes typingBounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-8px)} }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes spinReverse { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    @keyframes pulse { 0%,100%{opacity:0.6} 50%{opacity:1} }
    @keyframes fadePhrase { from { opacity:0; transform: translateY(4px); } to { opacity:1; transform: none; } }
    @keyframes tealPulse {
      0%, 100% { transform: scale(1);   box-shadow: 0 0 12px rgba(13,148,136,0.5); }
      50%       { transform: scale(1.2); box-shadow: 0 0 22px rgba(13,148,136,0.9); }
    }
    @keyframes cardReveal {
      from { opacity: 0; transform: translateY(24px) scale(0.97); }
      to   { opacity: 1; transform: none; }
    }
    .card-reveal { animation: cardReveal 0.45s cubic-bezier(0.22,1,0.36,1) forwards; }
    .followup-btn {
      width: 100%; text-align: left; padding: 10px 14px; border-radius: 10px;
      background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);
      color: var(--muted2); font-family: var(--font-body); font-size: 12px; font-weight: 400;
      cursor: pointer; transition: all 0.18s ease; display: flex; align-items: flex-start; gap: 8px;
    }
    .followup-btn:hover {
      background: rgba(13,148,136,0.08); border-color: rgba(13,148,136,0.3); color: var(--text);
    }
    .followup-btn:active { transform: scale(0.98); }
    .hc-toast {
      position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 9999;
      padding: 14px 28px; border-radius: 14px; font-size: 14px; font-weight: 600;
      background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.4);
      color: #10B981; backdrop-filter: blur(16px);
      animation: toastIn 0.4s cubic-bezier(0.22,1,0.36,1) forwards;
    }
    @keyframes toastIn { from { opacity:0; transform: translateX(-50%) translateY(-20px); } to { opacity:1; transform: translateX(-50%) translateY(0); } }
    .hc-recommended-badge {
      position: absolute; top: -1px; right: -1px; padding: 2px 8px; border-radius: 0 15px 0 10px;
      font-size: 9px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
      background: linear-gradient(135deg, rgba(13,148,136,0.9), rgba(14,165,233,0.9));
      color: white; z-index: 2;
    }
    .hc-card-hover:hover { border-color: rgba(255,255,255,0.16) !important; background: rgba(255,255,255,0.045) !important; }
    .hc-card-hover:active { transform: scale(0.985); }
    .ai-nav-btn {
      display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 8px;
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
      color: var(--muted2); font-family: var(--font-body); font-size: 11px; font-weight: 500;
      cursor: pointer; transition: all 0.15s ease; user-select: none;
    }
    .ai-nav-btn:hover { color: var(--text); border-color: rgba(255,255,255,0.16); background: rgba(255,255,255,0.06); }
    .ai-nav-btn:active { transform: scale(0.95); }

    /* ── P4: Extracted utility classes ───────────────────────────────────── */
    .section-label {
      font-size: 11px;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 14px;
    }
    .stat-card { padding: 18px 20px; }
    .stat-card .stat-label {
      font-size: 11px; color: var(--muted);
      text-transform: uppercase; letter-spacing: 0.08em;
    }
    .stat-card .stat-value {
      font-family: var(--font-display); 
      font-weight: 400; margin-top: 6px;
    }
    .stat-card .stat-sub {
      font-size: 11px; color: var(--muted); margin-top: 4px;
    }
    .kv-row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 8px 0; border-bottom: 1px solid var(--card-border);
    }
    .kv-row .kv-label { font-size: 12px; color: var(--muted); }
    .kv-row .kv-value { font-size: 12px; font-weight: 600; color: var(--text); }
    .ai-icon {
      width: 24px; height: 24px; border-radius: 8px;
      background: rgba(13,148,136,0.2); border: 1px solid rgba(13,148,136,0.35);
      display: flex; align-items: center; justify-content: center; font-size: 12px;
    }
    .ai-icon-lg {
      width: 32px; height: 32px; border-radius: 10px;
      background: rgba(13,148,136,0.2); border: 1px solid rgba(13,148,136,0.4);
      display: flex; align-items: center; justify-content: center; font-size: 16px;
    }
    .teal-bar {
      width: 32px; height: 2px; background: var(--teal);
      border-radius: 2px; margin-bottom: 14px;
    }
    .teal-bar-lg {
      width: 40px; height: 2px; background: var(--teal);
      border-radius: 2px; margin-bottom: 20px;
    }
    .error-card {
      padding: 12px 16px; border-radius: 10px;
      background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.2);
    }
    .error-card p.error-msg {
      font-size: 13px; color: #EF4444; margin-bottom: 8px;
    }

    /* ── P4: Keyboard navigation ────────────────────────────────────────── */
    *:focus-visible {
      outline: 2px solid var(--teal);
      outline-offset: 2px;
      border-radius: 4px;
    }
    *:focus:not(:focus-visible) { outline: none; }
    .btn:focus-visible, .chip:focus-visible, .back-btn:focus-visible,
    .ai-nav-btn:focus-visible, .followup-btn:focus-visible {
      outline: 2px solid var(--teal);
      outline-offset: 2px;
      box-shadow: 0 0 0 4px rgba(13,148,136,0.2);
    }
    .skip-link {
      position: absolute; top: -100px; left: 16px;
      padding: 12px 24px; background: var(--teal); color: white;
      border-radius: 8px; font-weight: 600; z-index: 9999;
      text-decoration: none; transition: top 0.2s;
    }
    .skip-link:focus { top: 16px; }

    /* Screen reader only */
    .sr-only {
      position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
    }
  `}</style>
);