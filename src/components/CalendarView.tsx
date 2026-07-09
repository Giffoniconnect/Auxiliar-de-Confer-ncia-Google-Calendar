/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  Plus, 
  Check, 
  AlertCircle,
  FolderPlus,
  Trash2,
  CalendarDays
} from 'lucide-react';
import { CalendarEvent, Task } from '../types';

interface CalendarViewProps {
  events: CalendarEvent[];
  tasks: Task[];
  onAddEvent: (eventData: Omit<CalendarEvent, 'id' | 'synced'>) => void;
  onDeleteEvent: (id: string) => void;
  isOnline: boolean;
}

export default function CalendarView({ 
  events, 
  tasks, 
  onAddEvent, 
  onDeleteEvent,
  isOnline 
}: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');

  // Event insertion form modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');

  // Calendar math helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const getFirstDayOfMonth = (y: number, m: number) => new Date(y, m, 1).getDay();

  // Month grid calculations
  const totalDays = getDaysInMonth(year, month);
  const startDayIndex = getFirstDayOfMonth(year, month); // 0 (Sun) to 6 (Sat)
  
  // Previous month padding
  const prevMonthIndex = month === 0 ? 11 : month - 1;
  const prevYear = month === 0 ? year - 1 : year;
  const daysInPrevMonth = getDaysInMonth(prevYear, prevMonthIndex);

  const gridCells: { date: Date; isCurrentMonth: boolean }[] = [];

  // Add padding from previous month
  for (let i = startDayIndex - 1; i >= 0; i--) {
    gridCells.push({
      date: new Date(prevYear, prevMonthIndex, daysInPrevMonth - i),
      isCurrentMonth: false
    });
  }

  // Add current month's days
  for (let i = 1; i <= totalDays; i++) {
    gridCells.push({
      date: new Date(year, month, i),
      isCurrentMonth: true
    });
  }

  // Add padding for next month (to fill 6-row grid: 42 cells)
  const remainingCells = 42 - gridCells.length;
  const nextMonthIndex = month === 11 ? 0 : month + 1;
  const nextYear = month === 11 ? year + 1 : year;
  for (let i = 1; i <= remainingCells; i++) {
    gridCells.push({
      date: new Date(nextYear, nextMonthIndex, i),
      isCurrentMonth: false
    });
  }

  // Week view math helper
  const getStartOfWeek = (d: Date) => {
    const day = d.getDay();
    const diff = d.getDate() - day; // adjust when day is sunday
    return new Date(d.setDate(diff));
  };

  const getWeekDays = (start: Date) => {
    const arr = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      arr.push(day);
    }
    return arr;
  };

  const currentWeekStart = getStartOfWeek(new Date(selectedDate));
  const weekDays = getWeekDays(currentWeekStart);

  // Filter events and tasks for a specific date (Format: YYYY-MM-DD)
  const getItemsForDate = (date: Date) => {
    const formattedDate = date.toISOString().split('T')[0];
    
    const dayEvents = events.filter(e => {
      const eventStartStr = e.start.split('T')[0];
      return eventStartStr === formattedDate;
    });

    const dayTasks = tasks.filter(t => t.dueDate === formattedDate);

    return { dayEvents, dayTasks };
  };

  const handlePrev = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else {
      const newDate = new Date(selectedDate);
      newDate.setDate(selectedDate.getDate() - 7);
      setSelectedDate(newDate);
      setCurrentDate(newDate);
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else {
      const newDate = new Date(selectedDate);
      newDate.setDate(selectedDate.getDate() + 7);
      setSelectedDate(newDate);
      setCurrentDate(newDate);
    }
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setEventDate(date.toISOString().split('T')[0]);
  };

  const handleAddEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const startISO = `${eventDate}T${startTime}:00`;
    const endISO = `${eventDate}T${endTime}:00`;

    onAddEvent({
      title: title.trim(),
      description: description.trim() || undefined,
      start: startISO,
      end: endISO,
      allDay: false,
      location: location.trim() || undefined
    });

    // Reset Form
    setTitle('');
    setDescription('');
    setLocation('');
    setShowAddModal(false);
  };

  const { dayEvents: selectedDayEvents, dayTasks: selectedDayTasks } = getItemsForDate(selectedDate);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="calendar-module">
      
      {/* Calendar Grid Section */}
      <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
        
        {/* Calendar Header controls */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-sky-400" />
              {viewMode === 'month' ? `${monthNames[month]} de ${year}` : 'Visão Semanal'}
            </h2>
            <p className="text-sm text-slate-400 font-medium">
              Selecione um dia para ver compromissos e tarefas detalhados.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex bg-slate-950 p-1.5 rounded-xl border border-slate-850">
              <button
                onClick={() => setViewMode('month')}
                className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all ${
                  viewMode === 'month' ? 'bg-sky-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                Mês
              </button>
              <button
                onClick={() => setViewMode('week')}
                className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all ${
                  viewMode === 'week' ? 'bg-sky-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                Semana
              </button>
            </div>

            {/* Nav Arrows */}
            <div className="flex border border-slate-800 bg-slate-950 rounded-xl overflow-hidden shadow-sm">
              <button 
                onClick={handlePrev}
                className="p-2 hover:bg-slate-800 border-r border-slate-850 text-slate-400 hover:text-sky-400 transition-colors"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
              <button 
                onClick={handleNext}
                className="p-2 hover:bg-slate-800 text-slate-400 hover:text-sky-400 transition-colors"
              >
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 text-center text-[10px] font-black text-slate-450 uppercase tracking-widest mb-2 border-b border-slate-850 pb-2">
          <div>Dom</div>
          <div>Seg</div>
          <div>Ter</div>
          <div>Qua</div>
          <div>Qui</div>
          <div>Sex</div>
          <div>Sáb</div>
        </div>

        {/* Month View Grid */}
        {viewMode === 'month' && (
          <div className="grid grid-cols-7 gap-1 border-t border-l border-slate-850 bg-slate-950 rounded-xl overflow-hidden">
            {gridCells.map((cell, idx) => {
              const { dayEvents, dayTasks } = getItemsForDate(cell.date);
              const isSelected = selectedDate.toDateString() === cell.date.toDateString();
              const isToday = new Date().toDateString() === cell.date.toDateString();
              
              return (
                <div
                  key={idx}
                  onClick={() => handleDateClick(cell.date)}
                  className={`min-h-[75px] sm:min-h-[85px] p-2 border-r border-b border-slate-850 flex flex-col justify-between cursor-pointer transition-all relative hover:bg-slate-800/40 ${
                    !cell.isCurrentMonth ? 'text-slate-600' : 'text-slate-350'
                  } ${isSelected ? 'bg-sky-500/10 font-bold ring-2 ring-sky-500/30 ring-inset' : ''}`}
                >
                  {/* Day Number */}
                  <div className="flex items-center justify-between">
                    <span className={`w-5.5 h-5.5 flex items-center justify-center text-xs rounded-full font-bold ${
                      isToday ? 'bg-sky-500 text-slate-950 font-black shadow-md' : ''
                    }`}>
                      {cell.date.getDate()}
                    </span>
                  </div>

                  {/* Indicators for Tasks & Events */}
                  <div className="space-y-1 mt-1 overflow-hidden max-h-[50px] w-full">
                    {dayEvents.slice(0, 2).map((evt) => (
                      <div 
                        key={evt.id} 
                        className="text-[9px] font-bold uppercase tracking-wide truncate bg-sky-500/10 text-sky-400 px-1.5 py-0.5 rounded leading-tight border border-sky-500/25"
                        title={evt.title}
                      >
                        {evt.title}
                      </div>
                    ))}
                    {dayTasks.slice(0, 2).map((tsk) => (
                      <div 
                        key={tsk.id} 
                        className={`text-[9px] font-bold uppercase tracking-wide truncate px-1.5 py-0.5 rounded leading-tight border ${
                          tsk.completed 
                            ? 'bg-slate-800 text-slate-500 line-through border-slate-850' 
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                        }`}
                        title={tsk.title}
                      >
                        {tsk.title}
                      </div>
                    ))}
                    {(dayEvents.length + dayTasks.length) > 4 && (
                      <div className="text-[8px] font-mono text-center text-slate-500 font-bold uppercase tracking-widest">
                        +{dayEvents.length + dayTasks.length - 4} MAIS
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Week View Grid */}
        {viewMode === 'week' && (
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((day, idx) => {
              const { dayEvents, dayTasks } = getItemsForDate(day);
              const isSelected = selectedDate.toDateString() === day.toDateString();
              const isToday = new Date().toDateString() === day.toDateString();

              return (
                <div
                  key={idx}
                  onClick={() => handleDateClick(day)}
                  className={`min-h-[140px] p-2 border border-slate-800 rounded-2xl flex flex-col cursor-pointer transition-all hover:bg-slate-800/40 ${
                    isSelected ? 'bg-sky-500/5 border-sky-500/35 shadow-md' : 'bg-slate-950/40'
                  }`}
                >
                  <div className="text-center pb-2 border-b border-slate-850">
                    <span className={`w-6 h-6 mx-auto flex items-center justify-center text-xs rounded-full font-black ${
                      isToday ? 'bg-sky-500 text-slate-950 shadow-md' : 'text-slate-300'
                    }`}>
                      {day.getDate()}
                    </span>
                  </div>

                  {/* Indicators for tasks & events */}
                  <div className="space-y-1 mt-2 flex-1 overflow-y-auto scrollbar-none">
                    {dayEvents.map(evt => (
                      <div 
                        key={evt.id} 
                        className="text-[9px] font-bold uppercase tracking-wider p-1 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 truncate"
                      >
                        {evt.title}
                      </div>
                    ))}
                    {dayTasks.map(tsk => (
                      <div 
                        key={tsk.id} 
                        className={`text-[9px] font-bold uppercase tracking-wider p-1 rounded border truncate ${
                          tsk.completed 
                            ? 'bg-slate-850 text-slate-500 line-through border-slate-800' 
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        }`}
                      >
                        {tsk.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* Selected Day Agenda Side Panel */}
      <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col h-full justify-between gap-4">
        
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-slate-850 pb-3">
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight text-white">
                Agenda do Dia
              </h3>
              <p className="text-[10px] text-sky-400 font-mono font-bold uppercase tracking-widest">
                {selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}
              </p>
            </div>

            <button
              onClick={() => setShowAddModal(true)}
              id="btn-open-add-event"
              className="p-2 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-xl transition-all shadow-md shrink-0"
              title="Adicionar compromisso ao calendário"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Agenda List */}
          <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1">
            
            {/* Events Header */}
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                Compromissos ({selectedDayEvents.length})
              </span>
              
              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-1 font-medium">Nenhum evento agendado neste dia.</p>
              ) : (
                <div className="space-y-2">
                  {selectedDayEvents.map(evt => {
                    const startFormatted = new Date(evt.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    const endFormatted = new Date(evt.end).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    
                    return (
                      <div 
                        key={evt.id} 
                        className="p-3.5 bg-slate-950/40 border border-slate-800 rounded-xl flex items-start gap-2.5 justify-between hover:border-slate-700 transition-colors"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">{evt.title}</h4>
                          {evt.description && <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">{evt.description}</p>}
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">
                            <span className="flex items-center gap-0.5">
                              <Clock className="w-3.5 h-3.5 text-slate-600" />
                              {startFormatted} - {endFormatted}
                            </span>
                            {evt.location && (
                              <span className="flex items-center gap-0.5 truncate">
                                <MapPin className="w-3.5 h-3.5 text-slate-600" />
                                {evt.location}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            if (window.confirm('Tem certeza de que deseja excluir este evento?')) {
                              onDeleteEvent(evt.id);
                            }
                          }}
                          id={`btn-delete-event-${evt.id}`}
                          className="text-slate-600 hover:text-rose-400 p-1.5 hover:bg-slate-800 rounded-lg transition-colors"
                          title="Excluir evento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tasks Header */}
            <div className="pt-3 border-t border-slate-850 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                Tarefas com Vencimento ({selectedDayTasks.length})
              </span>
              
              {selectedDayTasks.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-1 font-medium">Nenhuma tarefa pendente para hoje.</p>
              ) : (
                <div className="space-y-2">
                  {selectedDayTasks.map(tsk => (
                    <div 
                      key={tsk.id} 
                      className={`p-3 border rounded-xl flex items-center justify-between transition-colors ${
                        tsk.completed 
                          ? 'bg-slate-950/20 border-slate-850 text-slate-500' 
                          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300 font-bold'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className={`text-xs font-bold truncate ${tsk.completed ? 'line-through text-slate-650' : ''}`}>
                          {tsk.title}
                        </p>
                        {tsk.dueTime && (
                          <span className="text-[9px] font-mono text-slate-500 block font-bold">
                            ATÉ ÀS {tsk.dueTime}
                          </span>
                        )}
                      </div>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest border ${
                        tsk.completed 
                          ? 'bg-slate-800 text-slate-450 border-slate-750' 
                          : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {tsk.completed ? 'Concluída' : 'Pendente'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Offline indicator banner inside side panel */}
        {!isOnline && (
          <div className="flex items-center gap-2.5 bg-amber-500/10 text-amber-400 rounded-xl p-3.5 text-xs border border-amber-400/20">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
            <span className="font-medium">
              Suas alterações de calendário criadas offline serão sincronizadas com o Google Calendar ao se reconectar.
            </span>
          </div>
        )}
      </div>

      {/* Insert Calendar Event Modal Overlay */}
      {showAddModal && (
        <div 
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          id="add-event-modal"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl max-w-md w-full space-y-4">
            <div className="flex items-center justify-between border-b border-slate-850 pb-2">
              <h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
                <CalendarIcon className="w-4.5 h-4.5 text-sky-400" />
                Agendar Novo Compromisso
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold p-1 hover:bg-slate-800 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddEventSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Título do Compromisso</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Ex: Alinhamento de Projetos com a Equipe"
                  required
                  className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Descrição (Opcional)</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Informações relevantes, pautas ou pormenores..."
                  rows={2}
                  className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Local ou Link</label>
                <div className="relative">
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder="Ex: Google Meet ou Sala 2"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                  />
                  <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Horário de Início</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Horário de Término</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-850">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 bg-sky-500 hover:bg-sky-400 rounded-xl transition-all shadow-md"
                >
                  Criar Compromisso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
