import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Users, Eye, EyeOff, RotateCcw, HelpCircle, Download, Plus, Trash2, XIcon, ShieldQuestion } from 'lucide-react';

type FixedConstraint = { student: string; seatIndex: number };

export default function App() {
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(5);
  const [disabledSeats, setDisabledSeats] = useState<Set<number>>(new Set());
  const [students, setStudents] = useState<string[]>([]);
  const [newStudent, setNewStudent] = useState('');
  const [autoFillCount, setAutoFillCount] = useState<number | ''>('');
  
  const [viewMode, setViewMode] = useState<'public' | 'teacher'>('public');
  const [isSecretMode, setIsSecretMode] = useState(false);

  const [separateConstraints, setSeparateConstraints] = useState<[string, string][]>([]);
  const [togetherConstraints, setTogetherConstraints] = useState<[string, string][]>([]);
  const [fixedConstraints, setFixedConstraints] = useState<FixedConstraint[]>([]);

  const [sep1, setSep1] = useState('');
  const [sep2, setSep2] = useState('');
  const [tog1, setTog1] = useState('');
  const [tog2, setTog2] = useState('');
  const [fixStudent, setFixStudent] = useState('');
  const [fixSeat, setFixSeat] = useState<number | ''>('');

  const [arrangement, setArrangement] = useState<(string | null)[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // Clear constraints and setup when grid size changes
  useEffect(() => {
    setDisabledSeats(new Set());
    setFixedConstraints([]);
    setArrangement([]);
  }, [rows, cols]);

  // Clean invalid constraints when students are removed
  useEffect(() => {
    setSeparateConstraints(prev => prev.filter(c => students.includes(c[0]) && students.includes(c[1])));
    setTogetherConstraints(prev => prev.filter(c => students.includes(c[0]) && students.includes(c[1])));
    setFixedConstraints(prev => prev.filter(c => students.includes(c.student)));
  }, [students]);

  // Clear arrangement if state changes
  useEffect(() => {
    if (arrangement.length > 0) setArrangement([]);
  }, [students, separateConstraints, togetherConstraints, fixedConstraints]);

  const toggleDisabled = (idx: number) => {
    if (arrangement.length > 0) return; // Disallow editing empty seats if already generated
    setDisabledSeats(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleAutoFill = () => {
    if (typeof autoFillCount === 'number' && autoFillCount > 0) {
      const newStudents = Array.from({ length: autoFillCount }, (_, i) => `${i + 1}번`);
      setStudents(newStudents);
      setAutoFillCount('');
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStudent.trim() && !students.includes(newStudent.trim())) {
      setStudents([...students, newStudent.trim()]);
      setNewStudent('');
    }
  };

  const toRC = (idx: number) => {
    const r = Math.floor(idx / cols) + 1;
    const c = (idx % cols) + 1;
    return `${r}행 ${c}열`;
  };

  const handleReset = () => {
    if (window.confirm("초기화하시면 설정한 학생 명단과 제약 조건이 모두 삭제됩니다. 계속하시겠습니까?")) {
      setRows(5); setCols(5);
      setDisabledSeats(new Set());
      setStudents([]);
      setSeparateConstraints([]);
      setTogetherConstraints([]);
      setFixedConstraints([]);
      setArrangement([]);
      setIsSecretMode(false);
    }
  };

  const generateArrangement = (): (string | null)[] | null => {
    const totalValid = rows * cols - disabledSeats.size;
    if (students.length > totalValid) {
      alert("학생 수가 마련된 자리보다 많습니다!");
      return null;
    }
    if (students.length === 0) {
      alert("배정할 학생을 추가해 주세요!");
      return null;
    }

    const grid = new Array(rows * cols).fill(null);
    const unassignedStudents = [...students];

    // Place fixed
    for (const fc of fixedConstraints) {
      if (!students.includes(fc.student)) continue;
      if (disabledSeats.has(fc.seatIndex)) {
        alert(`고정석 지정 오류: ${fc.student} 학생의 지정석이 '없는 자리'입니다.`);
        return null;
      }
      if (grid[fc.seatIndex] !== null) {
        alert(`고정석 지정 오류: 여러 번 지정된 자리입니다.`);
        return null;
      }
      grid[fc.seatIndex] = fc.student;
      const index = unassignedStudents.indexOf(fc.student);
      if(index > -1) unassignedStudents.splice(index, 1);
    }

    // Shuffle
    unassignedStudents.sort(() => Math.random() - 0.5);

    const getNeighbors8 = (idx: number) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const res = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            res.push(nr * cols + nc);
          }
        }
      }
      return res;
    };

    const getNeighbors2 = (idx: number) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const res = [];
      if (c > 0) res.push(idx - 1);
      if (c < cols - 1) res.push(idx + 1);
      return res;
    };

    const isValid = (currentGrid: (string | null)[]) => {
      for (let i = 0; i < currentGrid.length; i++) {
        const studentA = currentGrid[i];
        if (!studentA) continue;

        // Separate
        for (const [s1, s2] of separateConstraints) {
          if (studentA === s1 || studentA === s2) {
            const target = studentA === s1 ? s2 : s1;
            const neighbors = getNeighbors8(i);
            if (neighbors.some(n => currentGrid[n] === target)) return false;
          }
        }

        // Together
        for (const [s1, s2] of togetherConstraints) {
          if (studentA === s1 || studentA === s2) {
            const target = studentA === s1 ? s2 : s1;
            const isTargetPlaced = currentGrid.includes(target);
            const neighbors = getNeighbors2(i);

            if (isTargetPlaced) {
              if (!neighbors.some(n => currentGrid[n] === target)) return false;
            } else {
              const hasEmptyValidNeighbor = neighbors.some(n => currentGrid[n] === null && !disabledSeats.has(n));
              if (!hasEmptyValidNeighbor) return false;
            }
          }
        }
      }
      return true;
    };

    let iterations = 0;
    const maxIterations = 30000;

    const solve = (currGrid: (string | null)[], unassigned: string[]): boolean => {
      iterations++;
      if (iterations > maxIterations) return false;
      if (unassigned.length === 0) return true;

      const student = unassigned[0];
      const remaining = unassigned.slice(1);

      const available = [];
      for (let i = 0; i < currGrid.length; i++) {
        if (currGrid[i] === null && !disabledSeats.has(i)) available.push(i);
      }

      // Randomize trying available seats
      for (let i = available.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [available[i], available[j]] = [available[j], available[i]];
      }

      for (const seat of available) {
        if (iterations > maxIterations) return false;
        currGrid[seat] = student;
        if (isValid(currGrid)) {
          if (solve(currGrid, remaining)) return true;
        }
        currGrid[seat] = null;
      }
      return false;
    };

    if (solve(grid, unassignedStudents)) {
      return grid;
    } else {
      alert("조건을 만족하는 배치를 찾을 수 없습니다! 제약 조건(시크릿 모드)이나 자리를 확인해 주세요.");
      return null;
    }
  };

  const handleDrawSeats = () => {
    const res = generateArrangement();
    if (!res) return;

    setIsDrawing(true);
    setCountdown(3);
    
    let tick = 3;
    const timer = setInterval(() => {
      tick -= 1;
      if (tick > 0) {
        setCountdown(tick);
      } else {
        clearInterval(timer);
        setArrangement(res);
        setIsDrawing(false);
        setCountdown(null);
      }
    }, 1000);
  };

  const exportHwp = () => {
    if (arrangement.length === 0) {
      alert("먼저 자리를 배치해 주세요.");
      return;
    }
    let tableRows = '';
    const displayIndices = [];

    if (viewMode === 'teacher') {
      for (let r = rows - 1; r >= 0; r--) {
        for (let c = cols - 1; c >= 0; c--) {
          displayIndices.push(r * cols + c);
        }
      }
    } else {
      for (let i = 0; i < rows * cols; i++) {
        displayIndices.push(i);
      }
    }

    for (let i = 0; i < rows; i++) {
      tableRows += '<tr>';
      for (let j = 0; j < cols; j++) {
        const idx = displayIndices[i * cols + j];
        const isX = disabledSeats.has(idx);
        const studentName = arrangement[idx] || '';
        tableRows += `<td class="${isX ? 'empty' : ''}">${isX ? 'X' : studentName}</td>`;
      }
      tableRows += '</tr>';
    }

    const htmlContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>비밀의자리배치</title>
      <style>
          table { width: 100%; border-collapse: collapse; text-align: center; font-family: 'Malgun Gothic', sans-serif; }
          th, td { border: 1px solid #000; padding: 15px; font-size: 16pt; height: 80px; }
          .empty { background-color: #f0f0f0; color: #999; }
      </style>
      </head>
      <body>
      <h1 style="text-align: center;">자리 배치도 (${viewMode === 'teacher' ? '교탁용-교사시점' : '게시용-학생시점'})</h1>
      <table>${tableRows}</table>
      </body></html>
    `;

    const blob = new Blob([htmlContent], { type: 'application/vnd.hancom.hwp;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `자리배치도_${new Date().toISOString().split('T')[0]}.hwp`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const displayIndices = Array.from({ length: rows * cols }, (_, i) => i);
  if (viewMode === 'teacher') displayIndices.reverse();

  return (
    <div className="w-full h-screen mx-auto max-w-[1280px] bg-[#f0f9ff] text-slate-800 font-sans flex flex-col p-4 md:p-6 overflow-hidden">
      
      {/* Header */}
      <header className="flex justify-between items-center mb-4 md:mb-6 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-500 p-2.5 rounded-2xl shadow-lg shadow-blue-200">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 underline underline-offset-4 decoration-blue-300">비밀의 자리 배치</h1>
            <p className="text-xs text-slate-500 font-medium hidden md:block">Secret Seat Arrangement Assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white/80 backdrop-blur p-1.5 rounded-full border border-blue-100 shadow-sm">
          <button onClick={() => setViewMode('teacher')} className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-bold transition-all shadow-md ${viewMode === 'teacher' ? 'bg-blue-500 text-white' : 'text-slate-500 hover:bg-blue-50'}`}>교탁용 <span className="hidden md:inline">(Teacher)</span></button>
          <button onClick={() => setViewMode('public')} className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-bold transition-all shadow-md ${viewMode === 'public' ? 'bg-blue-500 text-white' : 'text-slate-500 hover:bg-blue-50'}`}>게시용 <span className="hidden md:inline">(Student)</span></button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-col lg:flex-row flex-1 gap-4 md:gap-6 min-h-0">
        
        {/* Left Panel: Students & Secrets */}
        <aside className="w-full lg:w-72 flex flex-col gap-4 shrink-0 overflow-y-auto custom-scrollbar md:overflow-visible">
          {/* Student Panel */}
          <div className="bg-white rounded-[2rem] shadow-sm border border-blue-100/50 flex-1 flex flex-col min-h-[300px] overflow-hidden">
            <div className="p-4 md:p-5 border-b border-slate-100 shrink-0">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-bold flex items-center gap-2">
                  <span className="w-2 h-5 bg-blue-400 rounded-full"></span>
                  학생 명단 <span className="text-blue-500 text-sm font-mono">{students.length}명</span>
                </h2>
                <div className="flex gap-2">
                  <input type="number" min="1" max={rows * cols} value={autoFillCount} onChange={e => setAutoFillCount(e.target.value === '' ? '' : parseInt(e.target.value))} placeholder="예: 30" className="w-16 bg-slate-50 border-none rounded px-2 py-1 text-[10px] focus:ring-2 focus:ring-blue-200 outline-none" />
                  <button onClick={handleAutoFill} className="text-[10px] bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded font-bold text-slate-600 transition-colors whitespace-nowrap">
                    자동 채우기
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddStudent} className="flex gap-2">
                <input type="text" value={newStudent} onChange={e => setNewStudent(e.target.value)} placeholder="이름 직접 입력..." className="flex-1 bg-slate-50 border-none rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none" />
                <button type="submit" className="bg-blue-100 hover:bg-blue-200 text-blue-600 p-2 rounded-xl transition-colors"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
              </form>
            </div>

            <div className="flex-1 overflow-y-auto px-4 md:px-5 pb-4 md:pb-5 pt-3 custom-scrollbar">
              <div className="space-y-1.5 flex flex-col">
                {students.length === 0 ? (
                  <div className="text-slate-400 text-sm w-full text-center py-4">추가된 학생이 없습니다.</div>
                ) : students.map((s, idx) => {
                  const isFixed = fixedConstraints.find(fc => fc.student === s);
                  return (
                    <div key={s} className={`flex items-center justify-between p-2.5 rounded-xl transition-colors ${isFixed ? 'bg-blue-50/50 border border-blue-100' : 'hover:bg-slate-50 border border-transparent'}`}>
                      <span className={`text-xs font-mono font-bold ${isFixed ? 'text-blue-400' : 'text-slate-300'}`}>{(idx + 1).toString().padStart(2, '0')}</span>
                      <span className={`text-sm flex-1 ml-3 ${isFixed ? 'font-bold italic text-slate-700' : 'font-medium'}`}>{s}{isFixed && ' (Fixed)'}</span>
                      <button onClick={() => setStudents(prev => prev.filter(x => x !== s))} className={`transition-colors ${isFixed ? 'text-slate-400 hover:text-red-400' : 'text-slate-300 hover:text-red-400'}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Secret Mode Panel */}
          <div className="bg-slate-800 text-white rounded-[1.5rem] shadow-sm flex flex-col overflow-hidden shrink-0">
             <button onClick={() => setIsSecretMode(!isSecretMode)} className="flex items-center justify-between w-full px-4 md:px-5 py-3 md:py-4 hover:bg-slate-700 transition">
                <div className="flex items-center gap-2">
                  {isSecretMode ? <EyeOff className="text-amber-400" size={18}/> : <Eye className="text-amber-400" size={18}/>}
                  <span className="font-extrabold text-sm md:text-base tracking-wide">시크릿 모드 설정</span>
                </div>
                <div className="flex gap-2">
                  {(separateConstraints.length > 0 || togetherConstraints.length > 0 || fixedConstraints.length > 0) && (
                    <span className="text-[10px] md:text-xs font-bold bg-orange-500/20 text-orange-300 px-2 md:px-3 py-1 rounded border border-orange-500/30">설정 적용됨</span>
                  )}
                  <span className="text-[10px] md:text-xs font-bold bg-amber-400/20 text-amber-300 px-2 md:px-3 py-1 rounded-full">교사용</span>
                </div>
             </button>
             
             <AnimatePresence>
               {isSecretMode && (
                 <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="px-4 md:px-5 pb-4 md:pb-5 space-y-3">
                    
                    {/* Separate */}
                    <div className="bg-slate-700 p-3 rounded-2xl space-y-2">
                       <h3 className="text-rose-300 font-bold text-[11px] md:text-xs tracking-wide">⚠️ 따로 앉히기 (절대 인접 불가)</h3>
                       <div className="flex flex-col gap-2">
                          <div className="flex gap-1.5 md:gap-2">
                            <select value={sep1} onChange={e=>setSep1(e.target.value)} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-rose-500">
                                <option value="">학생 1</option>
                                {students.map(s => <option key={s} value={s} disabled={s===sep2}>{s}</option>)}
                            </select>
                            <select value={sep2} onChange={e=>setSep2(e.target.value)} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-rose-500">
                                <option value="">학생 2</option>
                                {students.map(s => <option key={s} value={s} disabled={s===sep1}>{s}</option>)}
                            </select>
                            <button onClick={() => { if(sep1 && sep2 && sep1!==sep2) setSeparateConstraints(p=>[...p, [sep1, sep2]]); setSep1(''); setSep2(''); }} className="bg-rose-500 hover:bg-rose-600 text-white p-2 rounded-lg transition"><Plus size={16}/></button>
                          </div>
                          {separateConstraints.map((c, i) => (
                            <div key={i} className="flex items-center justify-between bg-rose-500/10 border border-rose-500/30 text-rose-200 px-2.5 py-1.5 rounded-lg text-[10px] md:text-xs font-bold">
                              <span>{c[0]} <span className="font-light mx-1">↔️</span> {c[1]}</span>
                              <button onClick={() => setSeparateConstraints(p => p.filter((_, idx)=>idx!==i))} className="hover:text-white"><XIcon size={14}/></button>
                            </div>
                          ))}
                       </div>
                    </div>

                    {/* Together */}
                    <div className="bg-slate-700 p-3 rounded-2xl space-y-2">
                       <h3 className="text-teal-300 font-bold text-[11px] md:text-xs tracking-wide">🤝 함께 앉히기 (반드시 좌우 인접)</h3>
                       <div className="flex flex-col gap-2">
                          <div className="flex gap-1.5 md:gap-2">
                            <select value={tog1} onChange={e=>setTog1(e.target.value)} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-teal-500">
                                <option value="">학생 1</option>
                                {students.map(s => <option key={s} value={s} disabled={s===tog2}>{s}</option>)}
                            </select>
                            <select value={tog2} onChange={e=>setTog2(e.target.value)} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-teal-500">
                                <option value="">학생 2</option>
                                {students.map(s => <option key={s} value={s} disabled={s===tog1}>{s}</option>)}
                            </select>
                            <button onClick={() => { if(tog1 && tog2 && tog1!==tog2) setTogetherConstraints(p=>[...p, [tog1, tog2]]); setTog1(''); setTog2(''); }} className="bg-teal-500 hover:bg-teal-600 text-white p-2 rounded-lg transition"><Plus size={16}/></button>
                          </div>
                          {togetherConstraints.map((c, i) => (
                            <div key={i} className="flex items-center justify-between bg-teal-500/10 border border-teal-500/30 text-teal-200 px-2.5 py-1.5 rounded-lg text-[10px] md:text-xs font-bold">
                              <span>{c[0]} <span className="font-light mx-1">+</span> {c[1]}</span>
                              <button onClick={() => setTogetherConstraints(p => p.filter((_, idx)=>idx!==i))} className="hover:text-white"><XIcon size={14}/></button>
                            </div>
                          ))}
                       </div>
                    </div>

                    {/* Fixed */}
                    <div className="bg-slate-700 p-3 rounded-2xl space-y-2">
                       <h3 className="text-indigo-300 font-bold text-[11px] md:text-xs tracking-wide">📌 특정 자리 고정</h3>
                       <div className="flex flex-col gap-2">
                          <div className="flex gap-1.5 md:gap-2">
                            <select value={fixStudent} onChange={e=>setFixStudent(e.target.value)} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-indigo-500">
                                <option value="">학생 선택</option>
                                {students.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <select value={fixSeat} onChange={e=>setFixSeat(e.target.value !== '' ? Number(e.target.value) : '')} className="flex-1 rounded-lg border-none bg-slate-800 text-slate-200 text-xs p-2 outline-none focus:ring-2 focus:ring-indigo-500">
                                <option value="">자리 선택</option>
                                {Array.from({length: rows * cols}, (_, i) => i).map(i => (
                                   <option key={i} value={i} disabled={disabledSeats.has(i)}>{toRC(i)}{disabledSeats.has(i)?' (X)':''}</option>
                                ))}
                            </select>
                            <button onClick={() => { if(fixStudent && fixSeat !== '') { setFixedConstraints(p=>[...p.filter(x=>x.student!==fixStudent), {student: fixStudent, seatIndex: fixSeat as number}]); setFixStudent(''); setFixSeat(''); } }} className="bg-indigo-500 hover:bg-indigo-600 text-white p-2 rounded-lg transition"><Plus size={16}/></button>
                          </div>
                          {fixedConstraints.map((c, i) => (
                            <div key={i} className="flex items-center justify-between bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 px-2.5 py-1.5 rounded-lg text-[10px] md:text-xs font-bold">
                              <span>{c.student} <span className="font-light mx-1">→</span> {toRC(c.seatIndex)}</span>
                              <button onClick={() => setFixedConstraints(p => p.filter((_, idx)=>idx!==i))} className="hover:text-white"><XIcon size={14}/></button>
                            </div>
                          ))}
                       </div>
                    </div>

                 </motion.div>
               )}
             </AnimatePresence>
          </div>

        </aside>

        {/* Right Panel: Controls & Grid */}
        <section className="flex-1 flex flex-col gap-4 overflow-hidden">
          
          {/* Controls Bar */}
          <div className="bg-white rounded-[2rem] shadow-sm border border-blue-100/50 p-4 flex flex-col sm:flex-row items-center justify-between shrink-0 gap-4">
            <div className="flex items-center gap-8">
               <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cols (열)</span>
                  <input type="range" min="2" max="8" value={cols} onChange={e=>setCols(Number(e.target.value))} className="w-20 md:w-24 h-1.5 bg-blue-100 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                  <span className="text-sm font-mono font-bold text-blue-500 bg-blue-50 w-8 h-8 flex items-center justify-center rounded-lg">{cols}</span>
               </div>
               <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Rows (행)</span>
                  <input type="range" min="2" max="8" value={rows} onChange={e=>setRows(Number(e.target.value))} className="w-20 md:w-24 h-1.5 bg-blue-100 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                  <span className="text-sm font-mono font-bold text-blue-500 bg-blue-50 w-8 h-8 flex items-center justify-center rounded-lg">{rows}</span>
               </div>
            </div>
            
            <button onClick={() => setIsGuideOpen(true)} className="flex items-center gap-2 text-slate-400 hover:text-blue-500 transition-colors">
              <HelpCircle size={18} />
              <span className="text-xs font-bold">도움말</span>
            </button>
          </div>

          {/* Seat Grid Frame */}
          <div className="flex-1 bg-white rounded-[2.5rem] shadow-inner-lg border border-blue-100 p-4 md:p-8 flex flex-col items-center justify-center relative overflow-y-auto custom-scrollbar">
             
             {/* Info overlay when not generated */}
             {arrangement.length === 0 && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center flex items-center justify-center pointer-events-none z-10 w-full px-4">
                    <p className="bg-white/90 backdrop-blur-sm text-blue-600 px-4 py-2 text-xs md:text-sm font-bold inline-flex shadow-sm rounded-xl border border-blue-100">💡 빈칸을 클릭해 '없는 자리(X)'로 만드세요.</p>
                </div>
             )}

             {/* The Desk */}
             <div className="absolute top-0 bg-slate-100 px-8 md:px-12 py-1.5 rounded-b-xl border border-t-0 border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-widest z-10 hidden sm:block">
               Teacher's Desk (교탁)
             </div>
             {/* Mobile Desk fallback */}
             <div className="sm:hidden w-32 h-6 bg-slate-100 rounded-b-xl border border-t-0 border-slate-200 flex flex-center items-center justify-center text-[10px] font-bold text-slate-400 mb-4 shrink-0">
               교탁
             </div>

             {/* The Grid */}
             <div 
               className="w-full h-full max-h-full grid gap-2 md:gap-3 lg:gap-4 justify-center items-center place-content-center mt-4 sm:mt-8 pb-4"
               style={{ gridTemplateColumns: `repeat(${cols}, minmax(30px, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(30px, 1fr))` }}
             >
                <AnimatePresence>
                {displayIndices.map((absIdx) => {
                  const isX = disabledSeats.has(absIdx);
                  const student = arrangement.length > 0 ? arrangement[absIdx] : null;
                  
                  return (
                    <motion.div
                      layout
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                      key={absIdx} 
                      onClick={() => toggleDisabled(absIdx)}
                      className={`
                          w-full h-full aspect-[4/3] rounded-xl md:rounded-2xl flex flex-col items-center justify-center font-bold text-xs sm:text-sm md:text-base lg:text-lg transition-colors relative overflow-hidden group
                          ${isX 
                              ? 'bg-slate-200/50 border border-slate-200 cursor-pointer' 
                              : student 
                                  ? 'bg-blue-50 border border-blue-200 shadow-sm text-blue-700 cursor-default'
                                  : 'bg-slate-50 border border-slate-100 hover:border-blue-300 hover:bg-slate-100 cursor-pointer shadow-sm text-slate-300'
                          }
                      `}
                    >
                        {!isX && <span className="absolute top-1 left-1.5 md:top-2 md:left-2 text-[8px] md:text-[10px] font-mono text-slate-400 opacity-50">{toRC(absIdx).replace(' ', '')}</span>}
                        {isX ? (
                          <>
                           <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-50"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                          </>
                        ) : student ? <span className="z-10">{student}</span> : <span className="text-slate-300 font-bold group-hover:text-blue-300">?</span>}
                    </motion.div>
                  )
                })}
                </AnimatePresence>
             </div>
          </div>

          {/* Action Footer */}
          <footer className="flex flex-col sm:flex-row gap-2 md:gap-4 shrink-0">
            {arrangement.length > 0 ? (
              <button onClick={exportHwp} className="flex-1 bg-white border border-blue-200 text-blue-500 py-3 md:py-4 rounded-[1.5rem] font-bold shadow-sm flex items-center justify-center gap-2 hover:bg-blue-50 text-sm md:text-base transition-colors">
                <Download size={20} />
                <span className="hidden sm:inline">HWP</span> 결과 저장
              </button>
            ) : (
               <div className="flex-1 hidden sm:block"></div>
            )}
            
            <button onClick={handleDrawSeats} className="flex-[2] bg-blue-500 text-white py-3 md:py-4 rounded-[1.5rem] font-bold text-base md:text-lg shadow-lg shadow-blue-200 flex items-center justify-center gap-3 active:scale-95 transition-transform">
              <Users size={24} />
              {arrangement.length > 0 ? "다시 뽑기 (초기화)" : "자리 뽑기 시작!"}
            </button>
            
            <button onClick={handleReset} className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-3 md:py-4 rounded-[1.5rem] font-bold shadow-md flex items-center justify-center gap-2 transition-colors text-sm md:text-base">
              <RotateCcw size={20} />
              <span className="hidden sm:inline">전체</span> 초기화
            </button>
          </footer>

          {/* Fullscreen Countdown Overlay */}
          <AnimatePresence>
          {isDrawing && countdown !== null && (
             <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               className="fixed inset-0 bg-white/70 backdrop-blur-md z-50 flex items-center justify-center"
             >
                <motion.div 
                  key={countdown}
                  initial={{ scale: 0.5, opacity: 0, y: 50 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ duration: 0.5, type: 'spring' }}
                  className="text-9xl font-black text-sky-500 drop-shadow-2xl font-sans"
                >
                  {countdown}
                </motion.div>
             </motion.div>
          )}
          </AnimatePresence>
        </section>

      </main>

      {/* Guide Modal */}
      <AnimatePresence>
      {isGuideOpen && (
         <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
               initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white rounded-[2.5rem] p-8 md:p-10 max-w-xl w-full shadow-2xl relative"
            >
                <button onClick={() => setIsGuideOpen(false)} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition">
                   <XIcon size={24} />
                </button>
                <h3 className="text-2xl font-black text-sky-700 mb-6 flex items-center gap-3">
                   <HelpCircle /> 이용 가이드
                </h3>
                <div className="space-y-6">
                   <div className="flex gap-4 items-start">
                      <div className="bg-sky-100 text-sky-600 w-8 h-8 rounded-full flex items-center justify-center font-bold shrink-0">1</div>
                      <div>
                         <h4 className="font-bold text-lg">기본 설정</h4>
                         <p className="text-slate-600 mt-1">원하는 행과 열 크기를 지정하세요. 우측 배치도에서 빈칸을 클릭하면 <span className="font-bold text-slate-800">'없는 자리(X)'</span>로 지정할 수 있습니다.</p>
                      </div>
                   </div>
                   <div className="flex gap-4 items-start">
                      <div className="bg-sky-100 text-sky-600 w-8 h-8 rounded-full flex items-center justify-center font-bold shrink-0">2</div>
                      <div>
                         <h4 className="font-bold text-lg">학생 추가</h4>
                         <p className="text-slate-600 mt-1">좌측 패널에서 번호로 <b>일괄 자동 생성</b>하거나, 학생의 이름을 직접 <b>텍스트 입력</b>하여 명단을 만듭니다.</p>
                      </div>
                   </div>
                   <div className="flex gap-4 items-start">
                      <div className="bg-amber-100 text-amber-600 w-8 h-8 rounded-full flex items-center justify-center font-bold shrink-0">3</div>
                      <div>
                         <h4 className="font-bold text-lg">교사용 시크릿 모드 <Eye className="inline w-5 h-5 text-amber-500 mb-1"/></h4>
                         <p className="text-slate-600 mt-1">학생들은 모르게, 특정 학생끼리 <b>따로/함께 앉히거나 특정 자리에 고정</b>할 수 있는 숨겨진 패널입니다.</p>
                      </div>
                   </div>
                   <div className="flex gap-4 items-start">
                      <div className="bg-sky-100 text-sky-600 w-8 h-8 rounded-full flex items-center justify-center font-bold shrink-0">4</div>
                      <div>
                         <h4 className="font-bold text-lg">출력 및 저장</h4>
                         <p className="text-slate-600 mt-1">상단 <span className="font-bold text-slate-800">'게시용/교탁용'</span> 스위치로 시점을 변환한 뒤, HWP로 다운로드하여 인쇄나 게시판에 활용하세요.</p>
                      </div>
                   </div>
                </div>
            </motion.div>
         </div>
      )}
      </AnimatePresence>

      {/* Helper FAB */}
      <div className="fixed bottom-4 right-4 md:bottom-8 md:right-8 z-50">
        <button onClick={() => setIsGuideOpen(true)} className="bg-white w-12 h-12 rounded-full shadow-lg border border-blue-100 flex items-center justify-center text-blue-500 hover:rotate-12 transition-transform">
          <HelpCircle size={24} strokeWidth={3} />
        </button>
      </div>

    </div>
  );
}
