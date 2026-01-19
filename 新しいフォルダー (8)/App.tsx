
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  ChevronRight, 
  BarChart3, 
  ClipboardList, 
  LayoutDashboard, 
  TrendingUp, 
  Trash2, 
  Lightbulb, 
  ArrowLeft, 
  Download, 
  Database, 
  Search, 
  Scale, 
  History, 
  ArrowRight,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { Cattle, WeightRecord, View, DGResult } from './types';
import { getGrowthAnalysis } from './services/geminiService';

const calculateDGBetween = (prev: { date: string, weight: number } | null, curr: { date: string, weight: number }): { dg: number, days: number, gain: number } | null => {
  if (!prev || !prev.date || !curr.date) return null;
  const d1 = new Date(prev.date);
  const d2 = new Date(curr.date);
  const diffTime = d2.getTime() - d1.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return null;
  const gain = curr.weight - prev.weight;
  const dg = gain / diffDays;
  return { dg, days: diffDays, gain };
};

const calculateCurrentDG = (records: WeightRecord[]): DGResult | null => {
  if (records.length < 2) return null;
  const sorted = [...records].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const current = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  const result = calculateDGBetween(previous, current);
  if (!result) return null;
  return {
    currentDG: result.dg,
    periodDays: result.days,
    weightGain: result.gain,
    status: result.dg < 0.8 ? 'low' : result.dg > 1.2 ? 'high' : 'normal'
  };
};

const App: React.FC = () => {
  const [view, setView] = useState<View>('dashboard');
  const [cattles, setCattles] = useState<Cattle[]>(() => {
    const saved = localStorage.getItem('cattles');
    return saved ? JSON.parse(saved) : [];
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCattleId, setSelectedCattleId] = useState<string | null>(null);
  const [isAddingCattle, setIsAddingCattle] = useState(false);
  const [isAddingWeight, setIsAddingWeight] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [entryWeight, setEntryWeight] = useState<number | string>('');

  // クイック計算用State
  const [qPrevDate, setQPrevDate] = useState('');
  const [qPrevWeight, setQPrevWeight] = useState('');
  const [qCurrDate, setQCurrDate] = useState(new Date().toISOString().split('T')[0]);
  const [qCurrWeight, setQCurrWeight] = useState('');
  const [qResult, setQResult] = useState<{dg: number, days: number, gain: number} | null>(null);
  const [qError, setQError] = useState<string | null>(null);

  useEffect(() => { localStorage.setItem('cattles', JSON.stringify(cattles)); }, [cattles]);

  const filteredCattles = useMemo(() => {
    if (!searchQuery) return cattles;
    const query = searchQuery.trim();
    return cattles.filter(c => c.tagId.includes(query) || c.tagId.endsWith(query) || c.name.includes(query));
  }, [cattles, searchQuery]);

  const selectedCattle = cattles.find(c => c.id === selectedCattleId);
  const lastRecord = selectedCattle?.records.length ? selectedCattle.records[selectedCattle.records.length - 1] : null;

  const stats = useMemo(() => {
    const total = cattles.length;
    const recordsWithDG = cattles.filter(c => c.records.length >= 2);
    const avgDG = recordsWithDG.reduce((acc, c) => {
      const dg = calculateCurrentDG(c.records);
      return acc + (dg ? dg.currentDG : 0);
    }, 0) / (recordsWithDG.length || 1);
    return { total, avgDG };
  }, [cattles]);

  const handleQuickCalc = () => {
    setQError(null);
    const pW = parseFloat(qPrevWeight);
    const cW = parseFloat(qCurrWeight);
    if (!qPrevDate || !qCurrDate || isNaN(pW) || isNaN(cW)) {
      setQError("日付と体重をすべて入力してください");
      setQResult(null);
      return;
    }
    const res = calculateDGBetween({ date: qPrevDate, weight: pW }, { date: qCurrDate, weight: cW });
    if (!res) {
      setQError("日付が正しくありません（今回が前回より後か確認してください）");
      setQResult(null);
    } else {
      setQResult(res);
    }
  };

  const handleAddCattle = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newCattle: Cattle = {
      id: crypto.randomUUID(),
      name: formData.get('name') as string,
      tagId: formData.get('tagId') as string,
      breed: formData.get('breed') as string,
      birthDate: formData.get('birthDate') as string,
      sex: formData.get('sex') as any,
      targetDG: parseFloat(formData.get('targetDG') as string) || 1.0,
      records: []
    };
    setCattles([...cattles, newCattle]);
    setIsAddingCattle(false);
  };

  const handleAddWeight = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCattleId) return;
    const dateInput = (e.currentTarget.elements.namedItem('date') as HTMLInputElement).value;
    const newRecord: WeightRecord = {
      id: crypto.randomUUID(),
      date: dateInput,
      weight: parseFloat(entryWeight.toString())
    };
    setCattles(prev => prev.map(c => 
      c.id === selectedCattleId 
        ? { ...c, records: [...c.records, newRecord].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()) } 
        : c
    ));
    setIsAddingWeight(false);
    setAiAnalysis('');
  };

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">管理頭数</span>
            <div className="p-2 bg-emerald-50 rounded-lg"><ClipboardList className="w-5 h-5 text-emerald-600" /></div>
          </div>
          <div className="text-3xl font-bold text-slate-800">{stats.total} <span className="text-sm font-normal text-slate-400">頭</span></div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">平均DG</span>
            <div className="p-2 bg-blue-50 rounded-lg"><TrendingUp className="w-5 h-5 text-blue-600" /></div>
          </div>
          <div className="text-3xl font-bold text-slate-800">{stats.avgDG.toFixed(2)} <span className="text-sm font-normal text-slate-400">kg/日</span></div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">データ操作</span>
            <div className="p-2 bg-amber-50 rounded-lg"><Database className="w-5 h-5 text-amber-600" /></div>
          </div>
          <button onClick={() => {
            const dataStr = JSON.stringify(cattles, null, 2);
            const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
            const a = document.createElement('a');
            a.href = dataUri;
            a.download = `cowdg_export_${new Date().toISOString().split('T')[0]}.json`;
            a.click();
          }} className="flex items-center gap-2 text-amber-700 font-medium hover:underline"><Download className="w-4 h-4" /> データをエクスポート</button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-4">
          <Scale className="w-5 h-5 text-emerald-600" />
          <h3 className="text-lg font-bold text-slate-800">クイックDG計算</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-slate-400 uppercase block mb-3">前回記録</span>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={qPrevDate} onChange={(e) => setQPrevDate(e.target.value)} className="w-full p-2 bg-white border border-slate-200 rounded-lg outline-none text-sm" />
              <input type="number" step="0.1" placeholder="体重(kg)" value={qPrevWeight} onChange={(e) => setQPrevWeight(e.target.value)} className="w-full p-2 bg-white border border-slate-200 rounded-lg outline-none text-sm" />
            </div>
          </div>
          <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
            <span className="text-xs font-bold text-emerald-600 uppercase block mb-3">今回記録</span>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={qCurrDate} onChange={(e) => setQCurrDate(e.target.value)} className="w-full p-2 bg-white border border-emerald-200 rounded-lg outline-none text-sm" />
              <input type="number" step="0.1" placeholder="体重(kg)" value={qCurrWeight} onChange={(e) => setQCurrWeight(e.target.value)} className="w-full p-2 bg-white border border-emerald-200 rounded-lg outline-none text-sm font-bold text-emerald-700" />
            </div>
          </div>
        </div>
        <button onClick={handleQuickCalc} className="w-full bg-slate-800 text-white py-4 rounded-xl font-bold hover:bg-slate-900 transition-all mb-4 active:scale-[0.98]">計算する</button>
        {qError && <div className="p-4 bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2 text-sm"><AlertCircle className="w-4 h-4" /> {qError}</div>}
        {qResult && (
          <div className="p-6 bg-emerald-600 text-white rounded-2xl shadow-xl animate-in zoom-in duration-300">
            <div className="flex items-center gap-2 mb-4 border-b border-white/20 pb-2"><CheckCircle2 className="w-5 h-5" /><span className="font-bold">計算結果</span></div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div><span className="block text-[10px] opacity-70 uppercase font-black">期間</span><span className="text-xl font-black">{qResult.days}日</span></div>
              <div className="border-x border-white/20"><span className="block text-[10px] opacity-70 uppercase font-black">増体</span><span className="text-xl font-black">{qResult.gain.toFixed(1)}kg</span></div>
              <div><span className="block text-[10px] opacity-70 uppercase font-black text-white/90">デイリーゲイン</span><span className="text-2xl font-black">{qResult.dg.toFixed(2)}</span><span className="text-[10px] block opacity-70">kg/日</span></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderCattleList = () => (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl font-bold text-slate-800">個体一覧</h2>
        <div className="flex gap-2">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="識別ID(下5桁)などで検索" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <button onClick={() => setIsAddingCattle(true)} className="bg-emerald-600 text-white px-5 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 active:scale-95"><Plus className="w-5 h-5" /> 登録</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCattles.map(c => (
          <div key={c.id} onClick={() => { setSelectedCattleId(c.id); setView('cattle-detail'); }} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md cursor-pointer">
            <div className="flex justify-between items-start mb-4">
              <div><h3 className="font-bold text-lg">{c.name}</h3><p className="text-sm text-slate-500 font-mono tracking-tighter">ID: {c.tagId.slice(-5)}</p></div>
              <div className="px-2 py-1 rounded bg-slate-100 text-[10px] font-black">{c.records.length > 0 ? `最新: ${c.records[c.records.length-1].weight}kg` : '記録なし'}</div>
            </div>
            <div className="flex items-center justify-between text-sm text-emerald-600 font-bold"><span>詳細を見る</span><ChevronRight className="w-4 h-4" /></div>
          </div>
        ))}
      </div>
      {isAddingCattle && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-6 bg-emerald-600 text-white flex justify-between items-center"><h3 className="font-bold">個体登録</h3><button onClick={() => setIsAddingCattle(false)}><Plus className="w-6 h-6 rotate-45" /></button></div>
            <form onSubmit={handleAddCattle} className="p-6 space-y-4">
              <input required name="name" placeholder="名前" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
              <input required name="tagId" placeholder="個体識別番号" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
              <div className="grid grid-cols-2 gap-2">
                <select name="sex" className="p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none"><option>オス</option><option>メス</option><option>去勢</option></select>
                <input name="targetDG" type="number" step="0.1" defaultValue="0.9" placeholder="目標DG" className="p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
              </div>
              <button type="submit" className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold">登録完了</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderCattleDetail = () => {
    if (!selectedCattle) return null;
    const currentDGData = calculateCurrentDG(selectedCattle.records);
    return (
      <div className="space-y-6">
        <button onClick={() => setView('cattle-list')} className="flex items-center gap-1 text-slate-500 font-medium"><ArrowLeft className="w-4 h-4" /> 戻る</button>
        <div className="bg-emerald-600 p-6 rounded-2xl text-white shadow-lg">
          <div className="flex justify-between items-start">
            <div><h2 className="text-3xl font-black">{selectedCattle.name}</h2><p className="font-mono text-sm opacity-80">ID: {selectedCattle.tagId}</p></div>
            <div className="text-right"><span className="text-[10px] font-black block">目標DG</span><p className="text-2xl font-black">{selectedCattle.targetDG.toFixed(2)}</p></div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold block mb-1">直近DG</span>
            <p className="text-xl font-black text-emerald-600">{currentDGData ? currentDGData.currentDG.toFixed(2) : '--'}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold block mb-1">最新体重</span>
            <p className="text-xl font-black text-slate-800">{lastRecord ? lastRecord.weight : '--'}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold block mb-1">増体量</span>
            <p className="text-xl font-black text-slate-800">{currentDGData ? currentDGData.weightGain.toFixed(1) : '--'}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex justify-between items-center mb-4"><h3 className="font-bold">測定履歴</h3><button onClick={() => { setEntryWeight(lastRecord?.weight || ''); setIsAddingWeight(true); }} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold">+ 記録</button></div>
          <div className="space-y-2">
            {[...selectedCattle.records].reverse().map(r => (
              <div key={r.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl text-sm font-medium"><span>{r.date}</span><span className="font-bold text-slate-800">{r.weight} kg</span></div>
            ))}
          </div>
        </div>
        {isAddingWeight && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center"><h3 className="font-bold">体重記録: {selectedCattle.name}</h3><button onClick={() => setIsAddingWeight(false)}><Plus className="w-6 h-6 rotate-45" /></button></div>
              <form onSubmit={handleAddWeight} className="p-6 space-y-6">
                <input required name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-4 bg-slate-50 border rounded-2xl outline-none font-bold" />
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">体重(kg)</label>
                  <input required name="weight" type="number" step="0.1" value={entryWeight} onChange={(e) => setEntryWeight(e.target.value)} className="w-full p-5 bg-emerald-50 border-2 border-emerald-200 rounded-2xl text-4xl font-black text-emerald-700 text-center outline-none" autoFocus />
                  <div className="grid grid-cols-4 gap-2 mt-4">
                    {[-1.0, -0.5, +0.5, +1.0].map(diff => (
                      <button key={diff} type="button" onClick={() => setEntryWeight(prev => Math.max(0, (parseFloat(prev.toString()) || 0) + diff))} className="py-3 text-xs font-black rounded-xl border-2 bg-slate-50 active:scale-90">{diff > 0 ? `+${diff}` : diff}</button>
                    ))}
                  </div>
                </div>
                <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black text-lg active:scale-95 shadow-xl shadow-emerald-200">保存する</button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-24 selection:bg-emerald-100">
      <header className="bg-white border-b sticky top-0 z-40 px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2"><div className="bg-emerald-600 p-2 rounded-xl text-white"><TrendingUp className="w-5 h-5" /></div><h1 className="text-lg font-black tracking-tight">CowDG Master</h1></div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-6">
        {view === 'dashboard' && renderDashboard()}
        {view === 'cattle-list' && renderCattleList()}
        {view === 'cattle-detail' && renderCattleDetail()}
      </main>
      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm bg-slate-900 p-2 rounded-full z-50 flex items-center justify-around px-4 shadow-2xl">
        <button onClick={() => setView('dashboard')} className={`p-4 rounded-full transition-all ${view === 'dashboard' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}><LayoutDashboard className="w-6 h-6" /></button>
        <button onClick={() => setView('cattle-list')} className={`p-4 rounded-full transition-all ${view === 'cattle-list' || view === 'cattle-detail' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}><ClipboardList className="w-6 h-6" /></button>
        <button onClick={() => setIsAddingCattle(true)} className="p-4 rounded-full text-slate-500"><Plus className="w-6 h-6" /></button>
      </nav>
    </div>
  );
};

export default App;
