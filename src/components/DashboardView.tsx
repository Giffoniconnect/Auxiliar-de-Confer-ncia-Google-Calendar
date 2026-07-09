/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell, 
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Calendar, 
  Sparkles, 
  Flame, 
  Award,
  CircleCheck,
  Briefcase,
  User,
  Heart,
  BookOpen,
  Folder,
  AlertCircle
} from 'lucide-react';
import { Task, CalendarEvent } from '../types';

interface DashboardViewProps {
  tasks: Task[];
  events: CalendarEvent[];
}

export default function DashboardView({ tasks, events }: DashboardViewProps) {
  
  // Calculate task counts
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const pendingTasks = totalTasks - completedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Calculate streak (consecutive days of completed tasks or simple metric)
  const getDailyStreak = () => {
    // Group completed tasks by date
    const completedDates = new Set(
      tasks
        .filter(t => t.completed)
        .map(t => t.dueDate)
    );
    
    let streak = 0;
    const checkDate = new Date();
    
    while (true) {
      const dateStr = checkDate.toISOString().split('T')[0];
      if (completedDates.has(dateStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        // If streak is checked for today and there's none, check yesterday as well before breaking
        if (streak === 0) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          if (completedDates.has(yesterdayStr)) {
            streak++;
            yesterday.setDate(yesterday.getDate() - 1);
            // Continue the loop with yesterday's previous days
            checkDate.setDate(yesterday.getDate());
            continue;
          }
        }
        break;
      }
    }
    return streak;
  };

  const currentStreak = getDailyStreak();

  // Category counts
  const categoryCounts = tasks.reduce((acc, task) => {
    acc[task.category] = (acc[task.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const categoryMeta = {
    work: { label: 'Trabalho', color: '#6366f1', icon: Briefcase },
    personal: { label: 'Pessoal', color: '#f59e0b', icon: User },
    health: { label: 'Saúde', color: '#10b981', icon: Heart },
    learning: { label: 'Estudos', color: '#f43f5e', icon: BookOpen },
    other: { label: 'Outros', color: '#64748b', icon: Folder }
  };

  const categoryChartData = Object.entries(categoryCounts).map(([cat, count]) => ({
    name: categoryMeta[cat as Task['category']]?.label || cat,
    value: count,
    color: categoryMeta[cat as Task['category']]?.color || '#cbd5e1'
  }));

  // Daily task completion stats for the last 7 days
  const getWeeklyCompletionData = () => {
    const data = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayTasks = tasks.filter(t => t.dueDate === dateStr);
      const dayCompleted = dayTasks.filter(t => t.completed).length;
      
      const dayName = date.toLocaleDateString('pt-BR', { weekday: 'short' });
      
      data.push({
        name: dayName,
        'Tarefas Concluídas': dayCompleted,
        'Total de Tarefas': dayTasks.length,
      });
    }
    return data;
  };

  const weeklyChartData = getWeeklyCompletionData();

  // Monthly statistics comparing this month vs last month
  const getMonthlyStats = () => {
    const today = new Date();
    const currentMonthStr = today.toISOString().substring(0, 7); // YYYY-MM
    
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const lastMonthStr = lastMonth.toISOString().substring(0, 7);

    const currentMonthTasks = tasks.filter(t => t.dueDate.startsWith(currentMonthStr));
    const currentMonthCompleted = currentMonthTasks.filter(t => t.completed).length;

    const lastMonthTasks = tasks.filter(t => t.dueDate.startsWith(lastMonthStr));
    const lastMonthCompleted = lastMonthTasks.filter(t => t.completed).length;

    return {
      currentMonthCompleted,
      currentMonthTotal: currentMonthTasks.length,
      lastMonthCompleted,
      lastMonthTotal: lastMonthTasks.length
    };
  };

  const monthlyStats = getMonthlyStats();  return (
    <div className="space-y-6" id="dashboard-module">
      
      {/* Intro section */}
      <div>
        <h2 className="text-3xl font-black uppercase tracking-tighter text-white flex items-center gap-2">
          Dashboard de Produtividade
          <Sparkles className="w-5 h-5 text-sky-400 animate-pulse" />
        </h2>
        <p className="text-sm text-slate-400 font-medium">
          Acompanhe suas estatísticas de tarefas e compromissos sincronizados com o Google Calendar.
        </p>
      </div>

      {/* Bento Grid Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Tasks Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-sky-500/10 text-sky-400 border border-sky-500/20 rounded-xl shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Total de Tarefas</span>
            <span className="stat-value text-white block my-1">{totalTasks}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mt-0.5">{pendingTasks} PENDENTES</span>
          </div>
        </div>

        {/* Completion Rate Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Taxa de Conclusão</span>
            <span className="stat-value text-emerald-400 block my-1">{completionRate}%</span>
            <span className="text-[10px] text-emerald-400 font-black uppercase tracking-wider block mt-0.5">{completedTasks} CONCLUÍDAS</span>
          </div>
        </div>

        {/* Daily Streak Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-xl shrink-0">
            <Flame className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Foco Diário</span>
            <span className="stat-value text-rose-400 block my-1">{currentStreak}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mt-0.5">DIAS DE CONSISTÊNCIA</span>
          </div>
        </div>

        {/* Calendar Sync Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-sky-500/10 text-sky-400 border border-sky-500/20 rounded-xl shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Google Calendar</span>
            <span className="stat-value text-sky-400 block my-1">{events.length}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mt-0.5">COMPROMISSOS ATIVOS</span>
          </div>
        </div>

      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Productivity Over Time Area Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div>
            <h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-sky-400" />
              Rendimento dos Últimos 7 Dias
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              Histórico de tarefas planejadas vs. concluídas por dia.
            </p>
          </div>

          <div className="h-64">
            {totalTasks === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
                <AlertCircle className="w-6 h-6 mb-1 text-slate-600" />
                Nenhum dado disponível. Crie e complete tarefas para ver a evolução.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyChartData}>
                  <defs>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#f1f5f9' }} />
                  <Area 
                    type="monotone" 
                    dataKey="Tarefas Concluídas" 
                    stroke="#38bdf8" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorCompleted)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="Total de Tarefas" 
                    stroke="#475569" 
                    strokeDasharray="4 4"
                    fill="none" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Distribution Chart */}
        <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Foco por Categoria
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              Distribuição percentual das suas tarefas planejadas.
            </p>
          </div>

          <div className="h-44 flex items-center justify-center">
            {categoryChartData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
                <AlertCircle className="w-6 h-6 mb-1 text-slate-600" />
                Sem tarefas cadastradas.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                     data={categoryChartData}
                     cx="50%"
                     cy="50%"
                     innerRadius={45}
                     outerRadius={65}
                     paddingAngle={5}
                     dataKey="value"
                  >
                    {categoryChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', color: '#f1f5f9' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Legend/Labels lists */}
          <div className="grid grid-cols-2 gap-2 text-[11px] border-t border-slate-850 pt-3">
            {categoryChartData.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-1.5 font-bold text-slate-350 uppercase tracking-wider truncate">
                <span className="w-2.5 h-2.5 rounded-md shrink-0" style={{ backgroundColor: entry.color }} />
                <span className="truncate">{entry.name}: {entry.value}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Monthly Productivity comparison */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div>
          <h3 className="text-lg font-black uppercase tracking-tight text-white">Comparativo Mensal</h3>
          <p className="text-xs text-slate-450 font-medium">Suas estatísticas do mês atual em relação ao mês anterior.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Current Month */}
          <div className="border border-slate-800 rounded-xl p-5 bg-slate-950/40 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-sky-400">Este Mês</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-white">{monthlyStats.currentMonthCompleted}</span>
              <span className="text-xs font-mono text-slate-400 uppercase tracking-widest font-bold">de {monthlyStats.currentMonthTotal} CONCLUÍDAS</span>
            </div>
            
            {/* Progress bar */}
            <div className="w-full bg-slate-800 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-850">
              <div 
                className="bg-sky-500 h-full rounded-full transition-all"
                style={{ width: `${monthlyStats.currentMonthTotal > 0 ? (monthlyStats.currentMonthCompleted / monthlyStats.currentMonthTotal) * 100 : 0}%` }}
              />
            </div>
          </div>

          {/* Last Month */}
          <div className="border border-slate-800 rounded-xl p-5 bg-slate-950/40 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Mês Passado</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-slate-300">{monthlyStats.lastMonthCompleted}</span>
              <span className="text-xs font-mono text-slate-400 uppercase tracking-widest font-bold">de {monthlyStats.lastMonthTotal} CONCLUÍDAS</span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-slate-800 h-2.5 rounded-full mt-4 overflow-hidden border border-slate-850">
              <div 
                className="bg-slate-600 h-full rounded-full transition-all"
                style={{ width: `${monthlyStats.lastMonthTotal > 0 ? (monthlyStats.lastMonthCompleted / monthlyStats.lastMonthTotal) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
