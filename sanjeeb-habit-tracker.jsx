import { useState, useEffect, useRef, useCallback } from "react";

// ── Storage helpers ──────────────────────────────────────────────────────────
const save = async (key, val) => { try { await window.storage.set(key, JSON.stringify(val)); } catch {} };
const load = async (key, fallback) => { try { const r = await window.storage.get(key); return r ? JSON.parse(r.value) : fallback; } catch { return fallback; } };

// ── Date helpers ─────────────────────────────────────────────────────────────
const today = () => new Date().toISOString().split("T")[0];
const addDays = (d, n) => { const dt = new Date(d); dt.setDate(dt.getDate() + n); return dt.toISOString().split("T")[0]; };
const fmt = d => { const dt = new Date(d + "T00:00:00"); return dt.toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }); };
const isOverdue = d => d < today();
const isDueToday = d => d === today();

// ── AI call ──────────────────────────────────────────────────────────────────
async function askJarvis(messages) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: `You are JARVIS — Sanjeeb's personal AI study & habit assistant. You speak in a friendly, slightly witty tone mixing Hindi and English (Hinglish). You are concise, smart, and always helpful. You help with:
1. Study plan suggestions using the 1-4-7 spaced repetition system
2. Habit tracking motivation
3. Priority management
4. Daily schedule advice
Keep replies SHORT (3-5 sentences max). Use emojis occasionally. Address Sanjeeb by name.`,
      messages
    })
  });
  const data = await res.json();
  return data.content?.map(b => b.text || "").join("") || "Oops, something went wrong!";
}

// ── JARVIS CHAT ──────────────────────────────────────────────────────────────
function JarvisChat({ tasks, studySessions, open, onClose }) {
  const [msgs, setMsgs] = useState([{ role:"assistant", content:"Namaste Sanjeeb! 👋 Main JARVIS hoon — aapka personal AI assistant. Aaj kaise help karoon? Study plan chahiye, ya tasks ke baare mein baat karein? 🎯" }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [msgs]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    const context = `Current context: Tasks today: ${tasks.length}, completed: ${tasks.filter(t=>t.done).length}. Study sessions logged: ${studySessions.length}. Today: ${today()}.`;
    const newMsgs = [...msgs, { role:"user", content: userMsg }];
    setMsgs(newMsgs);
    setLoading(true);
    try {
      const apiMsgs = newMsgs.map(m => ({ role: m.role, content: m.content }));
      apiMsgs[0] = { role:"user", content: context + "\n\nUser says: " + userMsg };
      if (newMsgs.length > 1) {
        apiMsgs.splice(0, 1, { role:"user", content: context });
        apiMsgs.push({ role:"user", content: userMsg });
      }
      const reply = await askJarvis(newMsgs.slice(-6).map((m,i,arr) => {
        if (i===0 && m.role==="assistant") return null;
        return { role: m.role, content: i===0 ? context + "\n" + m.content : m.content };
      }).filter(Boolean));
      setMsgs(prev => [...prev, { role:"assistant", content: reply }]);
    } catch {
      setMsgs(prev => [...prev, { role:"assistant", content:"Network issue lag raha hai. Try again!" }]);
    }
    setLoading(false);
  };

  if (!open) return null;
  return (
    <div style={{ position:"fixed", bottom:80, right:20, width:340, height:480, background:"#0d1117", border:"1px solid #30363d", borderRadius:16, display:"flex", flexDirection:"column", zIndex:1000, boxShadow:"0 20px 60px rgba(0,0,0,0.6)" }}>
      <div style={{ padding:"12px 16px", borderBottom:"1px solid #21262d", display:"flex", justifyContent:"space-between", alignItems:"center", background:"linear-gradient(135deg,#1f6feb22,#388bfd11)", borderRadius:"16px 16px 0 0" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <div style={{ width:32, height:32, borderRadius:"50%", background:"linear-gradient(135deg,#1f6feb,#388bfd)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>🤖</div>
          <div>
            <div style={{ color:"#e6edf3", fontWeight:700, fontSize:13, fontFamily:"'Space Mono',monospace" }}>JARVIS</div>
            <div style={{ color:"#7d8590", fontSize:10 }}>Your AI Study Agent</div>
          </div>
        </div>
        <button onClick={onClose} style={{ background:"none", border:"none", color:"#7d8590", cursor:"pointer", fontSize:18, lineHeight:1 }}>×</button>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:12, display:"flex", flexDirection:"column", gap:8 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ display:"flex", justifyContent: m.role==="user" ? "flex-end":"flex-start" }}>
            <div style={{ maxWidth:"80%", padding:"8px 12px", borderRadius: m.role==="user" ? "12px 12px 2px 12px":"12px 12px 12px 2px", background: m.role==="user" ? "linear-gradient(135deg,#1f6feb,#388bfd)":"#161b22", color:"#e6edf3", fontSize:12.5, lineHeight:1.5, border: m.role==="assistant" ? "1px solid #30363d":"none" }}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display:"flex", gap:4, padding:"8px 12px" }}>
            {[0,1,2].map(i => <div key={i} style={{ width:6, height:6, borderRadius:"50%", background:"#388bfd", animation:`pulse 1s ${i*0.2}s infinite` }} />)}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div style={{ padding:10, borderTop:"1px solid #21262d", display:"flex", gap:8 }}>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Ask JARVIS anything..." style={{ flex:1, background:"#161b22", border:"1px solid #30363d", borderRadius:8, padding:"8px 12px", color:"#e6edf3", fontSize:12.5, outline:"none" }} />
        <button onClick={send} disabled={loading} style={{ background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"8px 12px", color:"#fff", cursor:"pointer", fontSize:14 }}>➤</button>
      </div>
    </div>
  );
}

// ── PRIORITY BADGE ───────────────────────────────────────────────────────────
const PriBadge = ({ p }) => {
  const cfg = { High:["#f85149","#3d1a1a"], Medium:["#e3b341","#3d2e00"], Low:["#3fb950","#0d2d1a"] };
  const [fg,bg] = cfg[p] || cfg.Low;
  return <span style={{ background:bg, color:fg, border:`1px solid ${fg}33`, borderRadius:4, padding:"1px 7px", fontSize:10, fontWeight:700, fontFamily:"'Space Mono',monospace" }}>{p}</span>;
};

// ── PROGRESS BAR ─────────────────────────────────────────────────────────────
const ProgressBar = ({ pct }) => (
  <div style={{ background:"#21262d", borderRadius:8, overflow:"hidden", height:8 }}>
    <div style={{ width:`${pct}%`, height:"100%", background: pct===100 ? "linear-gradient(90deg,#3fb950,#56d364)" : pct>50 ? "linear-gradient(90deg,#1f6feb,#388bfd)":"linear-gradient(90deg,#e3b341,#f0c760)", transition:"width 0.5s ease", borderRadius:8 }} />
  </div>
);

// ── TAB 1: DAILY TASKS ───────────────────────────────────────────────────────
function DailyTasks() {
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState({ name:"", time:"", priority:"Medium" });
  const [loaded, setLoaded] = useState(false);
  const [aiSuggesting, setAiSuggesting] = useState(false);

  useEffect(() => { load("tasks", []).then(d => { setTasks(d); setLoaded(true); }); }, []);
  useEffect(() => { if (loaded) save("tasks", tasks); }, [tasks, loaded]);

  const add = () => {
    if (!newTask.name.trim()) return;
    setTasks(prev => [...prev, { id: Date.now(), ...newTask, done: false, date: today() }]);
    setNewTask({ name:"", time:"", priority:"Medium" });
  };

  const toggle = id => setTasks(prev => prev.map(t => t.id===id ? {...t, done:!t.done} : t));
  const remove = id => setTasks(prev => prev.filter(t => t.id!==id));

  const todayTasks = tasks.filter(t => t.date === today()).sort((a,b) => {
    const o = { High:0, Medium:1, Low:2 };
    return (o[a.priority]||1) - (o[b.priority]||1);
  });
  const done = todayTasks.filter(t => t.done).length;
  const pct = todayTasks.length ? Math.round(done/todayTasks.length*100) : 0;

  const getAISuggestion = async () => {
    setAiSuggesting(true);
    try {
      const reply = await askJarvis([{ role:"user", content:`Sanjeeb ke aaj ${todayTasks.length} tasks hain, ${done} complete kiye. Remaining: ${todayTasks.filter(t=>!t.done).map(t=>t.name).join(", ")}. Ek short motivational tip do aur bolo konsa task pehle karna chahiye.` }]);
      alert("🤖 JARVIS: " + reply);
    } catch { alert("JARVIS unavailable right now!"); }
    setAiSuggesting(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      {/* Stats */}
      <div style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:12, padding:20 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div>
            <div style={{ color:"#7d8590", fontSize:11, fontFamily:"'Space Mono',monospace", marginBottom:2 }}>TODAY'S PROGRESS</div>
            <div style={{ color:"#e6edf3", fontSize:28, fontWeight:800 }}>{pct}<span style={{ fontSize:16, color:"#7d8590" }}>%</span></div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ color:"#3fb950", fontSize:22, fontWeight:700 }}>{done}<span style={{ color:"#7d8590", fontSize:14 }}>/{todayTasks.length}</span></div>
            <div style={{ color:"#7d8590", fontSize:11 }}>tasks done</div>
          </div>
        </div>
        <ProgressBar pct={pct} />
      </div>

      {/* Add Task */}
      <div style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:12, padding:20 }}>
        <div style={{ color:"#7d8590", fontSize:11, fontFamily:"'Space Mono',monospace", marginBottom:14 }}>+ ADD NEW TASK</div>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <input value={newTask.name} onChange={e=>setNewTask({...newTask,name:e.target.value})} onKeyDown={e=>e.key==="Enter"&&add()} placeholder="Task name..." style={{ background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
          <div style={{ display:"flex", gap:10 }}>
            <input type="time" value={newTask.time} onChange={e=>setNewTask({...newTask,time:e.target.value})} style={{ flex:1, background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
            <select value={newTask.priority} onChange={e=>setNewTask({...newTask,priority:e.target.value})} style={{ flex:1, background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }}>
              <option>High</option><option>Medium</option><option>Low</option>
            </select>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={add} style={{ flex:2, background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"10px", color:"#fff", fontWeight:700, cursor:"pointer", fontSize:13 }}>Add Task</button>
            <button onClick={getAISuggestion} disabled={aiSuggesting} style={{ flex:1, background:"linear-gradient(135deg,#1a1f2e,#1f2937)", border:"1px solid #30363d", borderRadius:8, padding:"10px", color:"#388bfd", fontWeight:700, cursor:"pointer", fontSize:12 }}>
              {aiSuggesting ? "⏳" : "🤖 Ask JARVIS"}
            </button>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {todayTasks.length === 0 && (
          <div style={{ textAlign:"center", color:"#7d8590", padding:40, background:"#161b22", borderRadius:12, border:"1px dashed #30363d" }}>
            No tasks today. Add some above! ☀️
          </div>
        )}
        {todayTasks.map(task => (
          <div key={task.id} style={{ background: task.done ? "#0d2119":"#161b22", border:`1px solid ${task.done?"#1a4731":"#30363d"}`, borderRadius:12, padding:"14px 16px", display:"flex", alignItems:"center", gap:12, transition:"all 0.2s" }}>
            <div onClick={()=>toggle(task.id)} style={{ width:20, height:20, borderRadius:6, border:`2px solid ${task.done?"#3fb950":"#30363d"}`, background: task.done?"#3fb950":"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all 0.2s" }}>
              {task.done && <span style={{ color:"#0d1117", fontSize:12, fontWeight:900 }}>✓</span>}
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ color: task.done?"#7d8590":"#e6edf3", textDecoration: task.done?"line-through":"none", fontSize:13, fontWeight:600 }}>{task.name}</div>
              {task.time && <div style={{ color:"#7d8590", fontSize:11, marginTop:2 }}>⏰ {task.time}</div>}
            </div>
            <PriBadge p={task.priority} />
            <button onClick={()=>remove(task.id)} style={{ background:"none", border:"none", color:"#7d8590", cursor:"pointer", fontSize:15, padding:4, opacity:0.6, flexShrink:0 }}>🗑</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── TAB 2: STUDY PLANNER ─────────────────────────────────────────────────────
function StudyPlanner() {
  const [sessions, setSessions] = useState([]);
  const [form, setForm] = useState({ subject:"", topic:"", date: today() });
  const [loaded, setLoaded] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPlan, setAiPlan] = useState("");
  const [showPlan, setShowPlan] = useState(false);

  useEffect(() => { load("studySessions", []).then(d => { setSessions(d); setLoaded(true); }); }, []);
  useEffect(() => { if (loaded) save("studySessions", sessions); }, [sessions, loaded]);

  const addSession = () => {
    if (!form.subject.trim() || !form.topic.trim()) return;
    const s = {
      id: Date.now(),
      subject: form.subject,
      topic: form.topic,
      learnedDate: form.date,
      rev1: addDays(form.date, 3),
      rev2: addDays(form.date, 6),
      rev1Done: false,
      rev2Done: false,
    };
    setSessions(prev => [s, ...prev]);
    setForm({ subject:"", topic:"", date: today() });
  };

  const toggleRev = (id, which) => setSessions(prev => prev.map(s => s.id===id ? {...s, [which]:!s[which]} : s));
  const remove = id => setSessions(prev => prev.filter(s => s.id!==id));

  const dueToday = sessions.filter(s => (isDueToday(s.rev1) && !s.rev1Done) || (isDueToday(s.rev2) && !s.rev2Done));
  const overdue = sessions.filter(s => (isOverdue(s.rev1) && !s.rev1Done) || (isOverdue(s.rev2) && !s.rev2Done));

  const getAIPlan = async () => {
    setAiLoading(true);
    setShowPlan(true);
    try {
      const sessionInfo = sessions.slice(0,10).map(s => `${s.subject} - ${s.topic} (learned ${s.learnedDate})`).join("\n");
      const reply = await askJarvis([{ role:"user", content:`Sanjeeb ne yeh topics padhe hain:\n${sessionInfo || "Abhi koi session nahi"}\n\nAaj due revisions: ${dueToday.map(s=>s.topic).join(", ") || "none"}\nOverdue: ${overdue.map(s=>s.topic).join(", ") || "none"}\n\nEk smart 1-4-7 spaced repetition study plan banao aaj ke liye. Batao konsa topic pehle revise karna chahiye aur kyun. Hinglish mein short answer do.` }]);
      setAiPlan(reply);
    } catch { setAiPlan("JARVIS temporarily unavailable. Try again!"); }
    setAiLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      {/* Alert: Today's revisions */}
      {(dueToday.length > 0 || overdue.length > 0) && (
        <div style={{ background:"#1a1a00", border:"1px solid #e3b34188", borderRadius:12, padding:16 }}>
          <div style={{ color:"#e3b341", fontWeight:700, fontSize:13, marginBottom:8 }}>📚 Aaj Revise Karo!</div>
          {dueToday.map(s => (
            <div key={s.id} style={{ display:"flex", gap:6, marginBottom:4, flexWrap:"wrap" }}>
              {isDueToday(s.rev1) && !s.rev1Done && <span style={{ background:"#3d2e00", color:"#e3b341", borderRadius:6, padding:"2px 8px", fontSize:11 }}>📗 {s.subject}: {s.topic} (Day+3 Revision)</span>}
              {isDueToday(s.rev2) && !s.rev2Done && <span style={{ background:"#3d2e00", color:"#e3b341", borderRadius:6, padding:"2px 8px", fontSize:11 }}>📗 {s.subject}: {s.topic} (Day+6 Revision)</span>}
            </div>
          ))}
          {overdue.map(s => (
            <div key={s.id} style={{ display:"flex", gap:6, marginBottom:4, flexWrap:"wrap" }}>
              {isOverdue(s.rev1) && !s.rev1Done && <span style={{ background:"#3d1a1a", color:"#f85149", borderRadius:6, padding:"2px 8px", fontSize:11 }}>🔴 {s.subject}: {s.topic} (OVERDUE Rev 1)</span>}
              {isOverdue(s.rev2) && !s.rev2Done && <span style={{ background:"#3d1a1a", color:"#f85149", borderRadius:6, padding:"2px 8px", fontSize:11 }}>🔴 {s.subject}: {s.topic} (OVERDUE Rev 2)</span>}
            </div>
          ))}
        </div>
      )}

      {/* AI Study Plan */}
      <div style={{ background:"#0d1a2d", border:"1px solid #1f6feb55", borderRadius:12, padding:16 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: showPlan?12:0 }}>
          <div style={{ color:"#388bfd", fontWeight:700, fontSize:13 }}>🤖 JARVIS Study Plan Generator</div>
          <button onClick={getAIPlan} disabled={aiLoading} style={{ background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"6px 14px", color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer" }}>
            {aiLoading ? "⏳ Planning..." : "Generate Plan"}
          </button>
        </div>
        {showPlan && (
          <div style={{ color:"#cdd9e5", fontSize:12.5, lineHeight:1.7, background:"#161b22", borderRadius:8, padding:12, whiteSpace:"pre-wrap" }}>
            {aiLoading ? "JARVIS is analyzing your study pattern... 🧠" : aiPlan}
          </div>
        )}
      </div>

      {/* Add Session */}
      <div style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:12, padding:20 }}>
        <div style={{ color:"#7d8590", fontSize:11, fontFamily:"'Space Mono',monospace", marginBottom:14 }}>+ LOG NEW STUDY SESSION</div>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <input value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder="Subject (e.g. Mathematics)" style={{ background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
          <input value={form.topic} onChange={e=>setForm({...form,topic:e.target.value})} placeholder="Topic (e.g. Integration by Parts)" style={{ background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
          <div style={{ display:"flex", gap:10, alignItems:"center" }}>
            <label style={{ color:"#7d8590", fontSize:12, whiteSpace:"nowrap" }}>Date Learned:</label>
            <input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={{ flex:1, background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
          </div>
          <button onClick={addSession} style={{ background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"10px", color:"#fff", fontWeight:700, cursor:"pointer", fontSize:13 }}>
            Add Session → Auto-schedule Revisions
          </button>
        </div>
      </div>

      {/* Sessions */}
      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        {sessions.length === 0 && (
          <div style={{ textAlign:"center", color:"#7d8590", padding:40, background:"#161b22", borderRadius:12, border:"1px dashed #30363d" }}>
            Koi session nahi. Pehla topic add karo! 📖
          </div>
        )}
        {sessions.map(s => {
          const r1Over = isOverdue(s.rev1) && !s.rev1Done;
          const r2Over = isOverdue(s.rev2) && !s.rev2Done;
          const r1Today = isDueToday(s.rev1);
          const r2Today = isDueToday(s.rev2);
          return (
            <div key={s.id} style={{ background:"#161b22", border:`1px solid ${r1Over||r2Over?"#f8514966":r1Today||r2Today?"#e3b34188":"#30363d"}`, borderRadius:12, padding:16 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                <div>
                  <div style={{ color:"#e6edf3", fontWeight:700, fontSize:14 }}>{s.subject}</div>
                  <div style={{ color:"#7d8590", fontSize:12, marginTop:2 }}>{s.topic}</div>
                  <div style={{ color:"#7d8590", fontSize:11, marginTop:2 }}>Learned: {fmt(s.learnedDate)}</div>
                </div>
                <button onClick={()=>remove(s.id)} style={{ background:"none", border:"none", color:"#7d8590", cursor:"pointer", fontSize:15 }}>🗑</button>
              </div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {/* Rev 1 */}
                <div onClick={()=>toggleRev(s.id,"rev1Done")} style={{ cursor:"pointer", background: s.rev1Done?"#0d2119":r1Over?"#3d1a1a":r1Today?"#3d2e00":"#0d1117", border:`1px solid ${s.rev1Done?"#1a4731":r1Over?"#f85149":r1Today?"#e3b341":"#30363d"}`, borderRadius:8, padding:"6px 12px", display:"flex", alignItems:"center", gap:6 }}>
                  <span style={{ color: s.rev1Done?"#3fb950":r1Over?"#f85149":r1Today?"#e3b341":"#7d8590", fontSize:11, fontWeight:700 }}>
                    {s.rev1Done?"✓":r1Over?"🔴":r1Today?"⚡":"○"} Rev 1: {fmt(s.rev1)}
                  </span>
                </div>
                {/* Rev 2 */}
                <div onClick={()=>toggleRev(s.id,"rev2Done")} style={{ cursor:"pointer", background: s.rev2Done?"#0d2119":r2Over?"#3d1a1a":r2Today?"#3d2e00":"#0d1117", border:`1px solid ${s.rev2Done?"#1a4731":r2Over?"#f85149":r2Today?"#e3b341":"#30363d"}`, borderRadius:8, padding:"6px 12px", display:"flex", alignItems:"center", gap:6 }}>
                  <span style={{ color: s.rev2Done?"#3fb950":r2Over?"#f85149":r2Today?"#e3b341":"#7d8590", fontSize:11, fontWeight:700 }}>
                    {s.rev2Done?"✓":r2Over?"🔴":r2Today?"⚡":"○"} Rev 2: {fmt(s.rev2)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── TAB 3: NOTIFICATIONS ─────────────────────────────────────────────────────
function Notifications() {
  const [perms, setPerms] = useState("default");
  const [reminders, setReminders] = useState([]);
  const [form, setForm] = useState({ label:"", time:"09:00", repeat:"daily" });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if ("Notification" in window) setPerms(Notification.permission);
    load("reminders", []).then(d => { setReminders(d); setLoaded(true); });
  }, []);
  useEffect(() => { if (loaded) save("reminders", reminders); }, [reminders, loaded]);

  const requestPerm = async () => {
    if ("Notification" in window) {
      const p = await Notification.requestPermission();
      setPerms(p);
    }
  };

  const addReminder = () => {
    if (!form.label.trim()) return;
    setReminders(prev => [...prev, { id:Date.now(), ...form, active:true }]);
    setForm({ label:"", time:"09:00", repeat:"daily" });
  };

  const toggle = id => setReminders(prev => prev.map(r => r.id===id ? {...r,active:!r.active} : r));
  const remove = id => setReminders(prev => prev.filter(r => r.id!==id));

  const testNotif = (label) => {
    if (perms === "granted") {
      new Notification("🔔 " + label, { body:"Sanjeeb, time ho gaya! 🎯", icon:"" });
    } else {
      alert("Pehle notification permission do!");
    }
  };

  // Schedule check every minute
  useEffect(() => {
    const interval = setInterval(() => {
      if (perms !== "granted") return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
      const day = now.getDay();
      reminders.filter(r => r.active && r.time === hhmm).forEach(r => {
        const shouldFire = r.repeat === "once" || r.repeat === "daily" || (r.repeat === "weekdays" && day >= 1 && day <= 5);
        if (shouldFire) new Notification("🔔 " + r.label, { body:"Sanjeeb, time ho gaya! 🎯" });
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [reminders, perms]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      {/* Permission Block */}
      <div style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:12, padding:20 }}>
        <div style={{ color:"#e6edf3", fontWeight:700, marginBottom:8 }}>🔔 Browser Notifications</div>
        <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
          <div style={{ padding:"6px 14px", borderRadius:20, fontSize:12, fontWeight:700, background: perms==="granted"?"#0d2119":perms==="denied"?"#3d1a1a":"#1a1a00", color: perms==="granted"?"#3fb950":perms==="denied"?"#f85149":"#e3b341", border:`1px solid ${perms==="granted"?"#1a4731":perms==="denied"?"#f8514944":"#e3b34144"}` }}>
            {perms==="granted"?"✓ Allowed":perms==="denied"?"✗ Blocked":"○ Not set"}
          </div>
          {perms !== "granted" && (
            <button onClick={requestPerm} style={{ background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"8px 16px", color:"#fff", fontWeight:700, cursor:"pointer", fontSize:12 }}>
              Allow Notifications
            </button>
          )}
          {perms === "denied" && <span style={{ color:"#7d8590", fontSize:11 }}>Browser settings mein manually allow karo</span>}
        </div>
      </div>

      {/* Add Reminder */}
      <div style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:12, padding:20 }}>
        <div style={{ color:"#7d8590", fontSize:11, fontFamily:"'Space Mono',monospace", marginBottom:14 }}>+ ADD REMINDER</div>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <input value={form.label} onChange={e=>setForm({...form,label:e.target.value})} placeholder="Reminder label (e.g. Study Time! 📚)" style={{ background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
          <div style={{ display:"flex", gap:10 }}>
            <input type="time" value={form.time} onChange={e=>setForm({...form,time:e.target.value})} style={{ flex:1, background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }} />
            <select value={form.repeat} onChange={e=>setForm({...form,repeat:e.target.value})} style={{ flex:1, background:"#0d1117", border:"1px solid #30363d", borderRadius:8, padding:"10px 14px", color:"#e6edf3", fontSize:13, outline:"none" }}>
              <option value="once">Once</option>
              <option value="daily">Every Day</option>
              <option value="weekdays">Weekdays</option>
            </select>
          </div>
          <button onClick={addReminder} style={{ background:"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", borderRadius:8, padding:"10px", color:"#fff", fontWeight:700, cursor:"pointer", fontSize:13 }}>Set Reminder</button>
        </div>
      </div>

      {/* Reminders List */}
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {reminders.length === 0 && (
          <div style={{ textAlign:"center", color:"#7d8590", padding:40, background:"#161b22", borderRadius:12, border:"1px dashed #30363d" }}>
            Koi reminder nahi. Upar se add karo! 🔔
          </div>
        )}
        {reminders.map(r => (
          <div key={r.id} style={{ background:"#161b22", border:`1px solid ${r.active?"#30363d":"#21262d"}`, borderRadius:12, padding:"14px 16px", display:"flex", alignItems:"center", gap:12, opacity:r.active?1:0.5 }}>
            <div style={{ flex:1 }}>
              <div style={{ color:"#e6edf3", fontWeight:600, fontSize:13 }}>{r.label}</div>
              <div style={{ color:"#7d8590", fontSize:11, marginTop:3 }}>⏰ {r.time} · {r.repeat==="once"?"One time":r.repeat==="daily"?"Every day":"Weekdays"}</div>
            </div>
            <button onClick={()=>testNotif(r.label)} style={{ background:"#161b22", border:"1px solid #30363d", borderRadius:6, padding:"4px 10px", color:"#7d8590", cursor:"pointer", fontSize:11 }}>Test</button>
            {/* Toggle */}
            <div onClick={()=>toggle(r.id)} style={{ width:36, height:20, borderRadius:10, background: r.active?"linear-gradient(135deg,#1f6feb,#388bfd)":"#21262d", cursor:"pointer", position:"relative", transition:"background 0.2s", flexShrink:0 }}>
              <div style={{ width:16, height:16, borderRadius:"50%", background:"#fff", position:"absolute", top:2, left: r.active?18:2, transition:"left 0.2s" }} />
            </div>
            <button onClick={()=>remove(r.id)} style={{ background:"none", border:"none", color:"#7d8590", cursor:"pointer", fontSize:15, flexShrink:0 }}>🗑</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState(0);
  const [jarvisOpen, setJarvisOpen] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [studySessions, setStudySessions] = useState([]);

  useEffect(() => {
    load("tasks", []).then(setTasks);
    load("studySessions", []).then(setStudySessions);
  }, []);

  const tabs = [
    { label:"✅ Daily Tasks", icon:"📋" },
    { label:"📚 Study Planner", icon:"🧠" },
    { label:"🔔 Reminders", icon:"⏰" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:"#0d1117", color:"#e6edf3", fontFamily:"'Inter',sans-serif", paddingBottom:80 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        ::-webkit-scrollbar { width:4px; }
        ::-webkit-scrollbar-track { background:#0d1117; }
        ::-webkit-scrollbar-thumb { background:#30363d; border-radius:2px; }
        @keyframes pulse { 0%,100%{opacity:.3;transform:scale(1)} 50%{opacity:1;transform:scale(1.3)} }
        input::placeholder { color:#4a5568; }
        input[type=date]::-webkit-calendar-picker-indicator { filter:invert(1) opacity(0.4); }
        input[type=time]::-webkit-calendar-picker-indicator { filter:invert(1) opacity(0.4); }
        select option { background:#161b22; color:#e6edf3; }
      `}</style>

      {/* Header */}
      <div style={{ background:"linear-gradient(180deg,#161b22 0%,#0d1117 100%)", borderBottom:"1px solid #21262d", padding:"20px 20px 0", position:"sticky", top:0, zIndex:100 }}>
        <div style={{ maxWidth:480, margin:"0 auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 }}>
            <div>
              <div style={{ fontFamily:"'Space Mono',monospace", fontSize:10, color:"#388bfd", letterSpacing:2, marginBottom:4 }}>PERSONAL OS</div>
              <div style={{ fontSize:20, fontWeight:800, background:"linear-gradient(135deg,#e6edf3,#7d8590)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
                Sanjeeb's Journal
              </div>
            </div>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontFamily:"'Space Mono',monospace", fontSize:10, color:"#7d8590" }}>{new Date().toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short"})}</div>
              <div style={{ color:"#3fb950", fontSize:11, fontWeight:600, marginTop:2 }}>● LIVE</div>
            </div>
          </div>
          {/* Tabs */}
          <div style={{ display:"flex", gap:4 }}>
            {tabs.map((t,i) => (
              <button key={i} onClick={()=>setTab(i)} style={{ flex:1, background:"none", border:"none", borderBottom:`2px solid ${tab===i?"#388bfd":"transparent"}`, padding:"8px 4px", color: tab===i?"#388bfd":"#7d8590", fontWeight: tab===i?700:500, fontSize:11, cursor:"pointer", fontFamily:"'Space Mono',monospace", transition:"all 0.2s", letterSpacing:0 }}>
                {t.icon}<br/><span style={{ fontSize:9 }}>{t.label.split(" ").slice(1).join(" ").toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth:480, margin:"0 auto", padding:20 }}>
        {tab === 0 && <DailyTasks />}
        {tab === 1 && <StudyPlanner />}
        {tab === 2 && <Notifications />}
      </div>

      {/* JARVIS FAB */}
      <button onClick={()=>setJarvisOpen(!jarvisOpen)} style={{ position:"fixed", bottom:20, right:20, width:56, height:56, borderRadius:"50%", background: jarvisOpen?"linear-gradient(135deg,#f85149,#ff6b6b)":"linear-gradient(135deg,#1f6feb,#388bfd)", border:"none", color:"#fff", fontSize:24, cursor:"pointer", boxShadow:"0 8px 24px rgba(31,111,235,0.4)", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.3s" }}>
        {jarvisOpen ? "✕" : "🤖"}
      </button>

      <JarvisChat tasks={tasks} studySessions={studySessions} open={jarvisOpen} onClose={()=>setJarvisOpen(false)} />
    </div>
  );
}
