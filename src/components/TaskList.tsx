/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Plus, 
  Clock, 
  Calendar, 
  Bell, 
  Tag, 
  Briefcase, 
  User, 
  Heart, 
  BookOpen, 
  Folder, 
  Check, 
  AlertCircle,
  HelpCircle,
  RotateCcw
} from 'lucide-react';
import { Task } from '../types';

interface TaskListProps {
  tasks: Task[];
  onAddTask: (taskData: Omit<Task, 'id' | 'synced'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  isOnline: boolean;
}

export default function TaskList({ 
  tasks, 
  onAddTask, 
  onToggleTask, 
  onDeleteTask,
  isOnline 
}: TaskListProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  
  // Quick-Add form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueTime, setDueTime] = useState('12:00');
  const [category, setCategory] = useState<Task['category']>('work');
  const [reminderMinutes, setReminderMinutes] = useState<number>(15);

  // Swipe detection per item
  const [swipingItemId, setSwipingItemId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<number>(0);
  const touchStartX = useRef<number>(0);
  const touchCurrentX = useRef<number>(0);
  const isSwiping = useRef<boolean>(false);

  // Helper for category styles
  const getCategoryMeta = (cat: Task['category']) => {
    switch (cat) {
      case 'work':
        return { label: 'Trabalho', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25 font-black text-[10px] tracking-wider uppercase', icon: Briefcase };
      case 'personal':
        return { label: 'Pessoal', color: 'bg-amber-500/10 text-amber-400 border-amber-500/25 font-black text-[10px] tracking-wider uppercase', icon: User };
      case 'health':
        return { label: 'Saúde', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 font-black text-[10px] tracking-wider uppercase', icon: Heart };
      case 'learning':
        return { label: 'Estudos', color: 'bg-rose-500/10 text-rose-400 border-rose-500/25 font-black text-[10px] tracking-wider uppercase', icon: BookOpen };
      default:
        return { label: 'Outros', color: 'bg-slate-700/20 text-slate-400 border-slate-700/30 font-black text-[10px] tracking-wider uppercase', icon: Folder };
    }
  };

  const handleTouchStart = (e: React.TouchEvent, itemId: string, isCompleted: boolean) => {
    if (isCompleted) return; // Only swipe to complete pending tasks
    touchStartX.current = e.touches[0].clientX;
    setSwipingItemId(itemId);
    isSwiping.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isSwiping.current || !swipingItemId) return;
    touchCurrentX.current = e.touches[0].clientX;
    const diff = touchCurrentX.current - touchStartX.current;
    
    // Only allow swiping to the right (positive values)
    if (diff > 0) {
      setSwipeOffset(Math.min(diff, 140)); // Cap the visual slide
    }
  };

  const handleTouchEnd = (itemId: string) => {
    if (!isSwiping.current) return;
    isSwiping.current = false;

    // If swiped more than 100px, complete the task
    if (swipeOffset >= 100) {
      // Trigger complete
      onToggleTask(itemId);
    }
    
    // Reset visual slide
    setSwipeOffset(0);
    setSwipingItemId(null);
  };

  // Mouse drag support (for desktop testing)
  const handleMouseDown = (e: React.MouseEvent, itemId: string, isCompleted: boolean) => {
    if (isCompleted) return;
    touchStartX.current = e.clientX;
    setSwipingItemId(itemId);
    isSwiping.current = true;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isSwiping.current) return;
      const diff = moveEvent.clientX - touchStartX.current;
      if (diff > 0) {
        setSwipeOffset(Math.min(diff, 140));
      }
    };

    const handleMouseUp = () => {
      isSwiping.current = false;
      if (swipeOffset >= 100) {
        onToggleTask(itemId);
      }
      setSwipeOffset(0);
      setSwipingItemId(null);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onAddTask({
      title,
      description: description.trim() || undefined,
      dueDate,
      dueTime: dueTime || undefined,
      completed: false,
      category,
      reminderMinutesBefore: reminderMinutes > 0 ? reminderMinutes : undefined,
    });

    // Reset Form
    setTitle('');
    setDescription('');
    setDueDate(new Date().toISOString().split('T')[0]);
    setDueTime('12:00');
    setCategory('work');
    setReminderMinutes(15);
    setShowAddForm(false);
  };

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    const statusMatch = 
      filter === 'all' ? true :
      filter === 'pending' ? !task.completed :
      task.completed;
      
    const categoryMatch = 
      categoryFilter === 'all' ? true :
      task.category === categoryFilter;

    return statusMatch && categoryMatch;
  });

  return (
    <div className="space-y-6" id="tasks-module">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black uppercase tracking-tighter text-white flex items-center gap-2">
            Minhas Tarefas
            <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 font-mono">
              {tasks.filter(t => !t.completed).length} PENDENTES
            </span>
          </h2>
          <p className="text-sm text-slate-400 font-medium">
            Adicione e gerencie suas tarefas de rotina integradas ao calendário.
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          id="btn-toggle-add-task"
          className="flex items-center justify-center gap-2 px-5 py-3 bg-sky-500 text-slate-950 rounded-xl hover:bg-sky-400 active:scale-[0.98] transition-all font-black tracking-wider uppercase text-xs self-start sm:self-auto shadow-md"
        >
          <Plus className="w-4 h-4" />
          {showAddForm ? 'Fechar Formulário' : 'Nova Tarefa'}
        </button>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <form 
          onSubmit={handleSubmit} 
          id="add-task-form"
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5 transition-all"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Título da Tarefa</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Ex: Revisar apresentação da conferência"
                required
                className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Descrição (Opcional)</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Detalhes adicionais ou links do evento..."
                rows={2}
                className="w-full px-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Data de Vencimento</label>
              <div className="relative">
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                />
                <Calendar className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Horário</label>
              <div className="relative">
                <input
                  type="time"
                  value={dueTime}
                  onChange={e => setDueTime(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                />
                <Clock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Categoria</label>
              <div className="relative">
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as Task['category'])}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm appearance-none"
                >
                  <option value="work">Trabalho</option>
                  <option value="personal">Pessoal</option>
                  <option value="health">Saúde</option>
                  <option value="learning">Estudos</option>
                  <option value="other">Outros</option>
                </select>
                <Tag className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Lembrete Antecipado</label>
              <div className="relative">
                <select
                  value={reminderMinutes}
                  onChange={e => setReminderMinutes(Number(e.target.value))}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-800 bg-slate-950 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm appearance-none"
                >
                  <option value={0}>Sem Lembrete</option>
                  <option value={5}>5 minutos antes</option>
                  <option value={15}>15 minutos antes</option>
                  <option value={30}>30 minutos antes</option>
                  <option value={60}>1 hora antes</option>
                  <option value={1440}>1 dia antes</option>
                </select>
                <Bell className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 bg-sky-500 hover:bg-sky-400 rounded-xl transition-all shadow-md"
            >
              Salvar Tarefa
            </button>
          </div>
        </form>
      )}

      {/* Filters bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-850 pb-4">
        <div className="flex gap-2">
          {(['all', 'pending', 'completed'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded-lg transition-all ${
                filter === tab
                  ? 'bg-sky-500 text-slate-950 font-black'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              {tab === 'all' && 'Todas'}
              {tab === 'pending' && 'Pendentes'}
              {tab === 'completed' && 'Concluídas'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Filtrar Categoria:</span>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="text-xs font-bold border border-slate-800 rounded-lg bg-slate-900 text-slate-200 px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-sky-500"
          >
            <option value="all">Todas as Categorias</option>
            <option value="work">Trabalho</option>
            <option value="personal">Pessoal</option>
            <option value="health">Saúde</option>
            <option value="learning">Estudos</option>
            <option value="other">Outros</option>
          </select>
        </div>
      </div>

      {/* Touch Gesture Prompt / Tutorial */}
      {filteredTasks.some(t => !t.completed) && (
        <div className="hidden lg:flex items-center gap-2.5 bg-sky-500/5 text-sky-400 rounded-xl p-4.5 text-xs border border-sky-500/10">
          <AlertCircle className="w-4 h-4 shrink-0 text-sky-400" />
          <span>
            <strong className="uppercase font-black tracking-wider">Dica de Gestual:</strong> Você pode arrastar/deslizar qualquer tarefa pendente para a direita para marcá-la como concluída instantaneamente!
          </span>
        </div>
      )}

      {/* Tasks List Container */}
      <div className="space-y-3" id="tasks-list">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12 bg-slate-900 border border-slate-800 rounded-2xl">
            <HelpCircle className="w-10 h-10 mx-auto text-slate-650 mb-2" />
            <p className="text-slate-400 font-black uppercase tracking-wider text-sm">Nenhuma tarefa encontrada.</p>
            <p className="text-slate-500 text-xs mt-0.5 font-medium">Adicione uma tarefa para iniciar o seu acompanhamento.</p>
          </div>
        ) : (
          filteredTasks.map(task => {
            const { label, color, icon: CatIcon } = getCategoryMeta(task.category);
            const isSwipingThis = swipingItemId === task.id;
            const percentage = isSwipingThis ? Math.min((swipeOffset / 100) * 100, 100) : 0;
            
            return (
              <div
                key={task.id}
                id={`task-item-${task.id}`}
                onTouchStart={e => handleTouchStart(e, task.id, task.completed)}
                onTouchMove={handleTouchMove}
                onTouchEnd={() => handleTouchEnd(task.id)}
                onMouseDown={e => handleMouseDown(e, task.id, task.completed)}
                className="relative overflow-hidden bg-slate-900 rounded-2xl border border-slate-800/80 touch-swipe-action select-none transition-shadow hover:shadow-md task-item"
              >
                {/* Visual completion milestone trigger background */}
                {!task.completed && (
                  <div 
                    className="absolute inset-0 bg-emerald-500 flex items-center pl-4 text-white transition-opacity duration-100"
                    style={{ 
                      opacity: isSwipingThis ? 0.85 : 0,
                      width: isSwipingThis ? `${Math.max(swipeOffset, 40)}px` : '0px'
                    }}
                  >
                    <Check className={`w-5 h-5 shrink-0 transition-transform ${percentage >= 100 ? 'scale-125' : 'scale-100'}`} />
                  </div>
                )}

                {/* Main Slide Card */}
                <div
                  style={{ 
                    transform: isSwipingThis ? `translateX(${swipeOffset}px)` : 'translateX(0)',
                    transition: isSwipingThis ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                  className="bg-slate-900 p-4.5 flex items-start gap-3.5 relative z-10"
                >
                  {/* Action Checkbox */}
                  <button
                    onClick={() => onToggleTask(task.id)}
                    id={`btn-toggle-status-${task.id}`}
                    className="mt-0.5 text-slate-500 hover:text-sky-450 transition-colors focus:outline-none shrink-0"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5.5 h-5.5 text-emerald-400 fill-emerald-950/20" />
                    ) : (
                      <Circle className="w-5.5 h-5.5 text-slate-700 hover:border-sky-450" />
                    )}
                  </button>

                  {/* Task info */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs px-2.5 py-0.5 rounded-md border font-black flex items-center gap-1 ${color}`}>
                        <CatIcon className="w-3.5 h-3.5" />
                        {label}
                      </span>
                      
                      {!task.synced && (
                        <span className="offline-badge text-amber-400 border border-amber-400/30">
                          Offline
                        </span>
                      )}

                      {task.reminderMinutesBefore ? (
                        <span className="text-[10px] bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.5 rounded font-black tracking-wider uppercase flex items-center gap-0.5">
                          <Bell className="w-3 h-3 text-sky-400" />
                          {task.reminderMinutesBefore >= 1440 
                            ? '1 dia' 
                            : task.reminderMinutesBefore >= 60 
                            ? `${task.reminderMinutesBefore / 60}h` 
                            : `${task.reminderMinutesBefore}m`}
                        </span>
                      ) : null}
                    </div>

                    <h3 className={`text-sm font-bold text-white break-words leading-tight ${task.completed ? 'line-through text-slate-500 decoration-slate-700' : ''}`}>
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className={`text-xs text-slate-450 leading-relaxed ${task.completed ? 'line-through text-slate-600' : ''}`}>
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] font-mono text-slate-500 font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-600" />
                        {task.dueDate.split('-').reverse().join('/')}
                      </span>
                      {task.dueTime && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-600" />
                          {task.dueTime}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => {
                      if (window.confirm('Tem certeza de que deseja excluir esta tarefa?')) {
                        onDeleteTask(task.id);
                      }
                    }}
                    id={`btn-delete-task-${task.id}`}
                    className="text-slate-650 hover:text-rose-400 p-1.5 hover:bg-slate-800 rounded-lg transition-all shrink-0 self-center"
                    title="Excluir tarefa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
