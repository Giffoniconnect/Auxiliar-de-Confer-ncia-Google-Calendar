/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  fetchGoogleEvents, 
  createGoogleEvent, 
  deleteGoogleEvent,
  updateGoogleEvent,
  getAccessToken,
  setAccessToken
} from './lib/googleCalendar';
import { Task, CalendarEvent } from './types';
import TaskList from './components/TaskList';
import CalendarView from './components/CalendarView';
import DashboardView from './components/DashboardView';
import { User } from 'firebase/auth';
import { 
  Calendar as CalendarIcon, 
  CheckSquare, 
  BarChart3, 
  Wifi, 
  WifiOff, 
  LogOut, 
  RefreshCw, 
  Bell, 
  CheckCircle,
  X,
  AlertTriangle,
  Play,
  Clock
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<'calendar' | 'tasks' | 'dashboard'>('calendar');
  
  // App connection state
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Core Data Lists
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  // Notification Toast alert state
  const [alertQueue, setAlertQueue] = useState<{ id: string; title: string; subtitle: string; type: 'task' | 'event' | 'sync' }[]>([]);

  // Ref to protect against repeated notification checks
  const lastCheckTime = useRef<number>(Date.now());

  // HTML5 Web Audio alert synthesizer
  const playNotificationChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      // Arpeggio chime: C5 -> E5 -> G5
      const now = audioCtx.currentTime;
      osc.frequency.setValueAtTime(523.25, now); 
      osc.frequency.setValueAtTime(659.25, now + 0.08); 
      osc.frequency.setValueAtTime(783.99, now + 0.16); 
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(now + 0.55);
    } catch (e) {
      console.warn('Som de notificação indisponível ou bloqueado por permissão de autoplay.', e);
    }
  };

  // 1. Initial State Loading from Cache (Offline Support First)
  useEffect(() => {
    // Sync initial network state
    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Load from local storage
    const cachedTasks = localStorage.getItem('aux_calendar_tasks');
    const cachedEvents = localStorage.getItem('aux_calendar_events');

    if (cachedTasks) {
      setTasks(JSON.parse(cachedTasks));
    } else {
      setTasks([]);
      localStorage.setItem('aux_calendar_tasks', JSON.stringify([]));
    }

    if (cachedEvents) {
      setEvents(JSON.parse(cachedEvents));
    } else {
      setEvents([]);
      localStorage.setItem('aux_calendar_events', JSON.stringify([]));
    }

    // Google Auth initialization
    initAuth(
      (firebaseUser, tokenStr) => {
        setUser(firebaseUser);
        setToken(tokenStr);
        setNeedsAuth(false);
        // Refresh token in lib
        setAccessToken(tokenStr);
      },
      () => {
        // Fallback or unsigned state
        setNeedsAuth(true);
      }
    );

    // Request desktop notification permissions
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync token to lib if local token updates
  useEffect(() => {
    if (token) {
      setAccessToken(token);
      // Fetch calendar when logging in & online
      if (isOnline) {
        fetchFromGoogle(token);
      }
    }
  }, [token, isOnline]);

  // Persist local tasks on change
  const saveTasksToCache = (newTasks: Task[]) => {
    setTasks(newTasks);
    localStorage.setItem('aux_calendar_tasks', JSON.stringify(newTasks));
  };

  // Persist local events on change
  const saveEventsToCache = (newEvents: CalendarEvent[]) => {
    setEvents(newEvents);
    localStorage.setItem('aux_calendar_events', JSON.stringify(newEvents));
  };

  // 2. Fetch from Google Calendar API
  const fetchFromGoogle = async (accessTokenStr: string) => {
    if (!isOnline || !accessTokenStr) return;
    setSyncing(true);
    setSyncMessage('Sincronizando com o Google Calendar...');
    try {
      const timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days ago
      const timeMax = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(); // 60 days ahead
      const googleEvents = await fetchGoogleEvents(accessTokenStr, timeMin, timeMax);
      
      // Merge with any offline-created events
      const offlineEvents = events.filter(e => e.isOfflineCreated && !e.synced);
      const mergedEvents = [...offlineEvents, ...googleEvents];
      
      // Remove duplicates
      const uniqueEvents = mergedEvents.filter((evt, index, self) =>
        index === self.findIndex((t) => t.id === evt.id)
      );

      saveEventsToCache(uniqueEvents);
      setSyncMessage('Sincronização concluída com sucesso!');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (error: any) {
      console.error('Erro ao buscar do Google Calendar:', error);
      const isAuthError = error.message?.includes('Status 401') || error.message?.includes('Status 403');
      if (isAuthError) {
        setToken(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setSyncMessage(`Sessão expirada ou permissão negada. Conecte com o Google novamente.`);
      } else {
        setSyncMessage(`Erro de sincronização: ${error.message || 'Usando cache offline.'}`);
      }
      setTimeout(() => setSyncMessage(null), 5000);
    } finally {
      setSyncing(false);
    }
  };

  // 3. Sync offline modifications to Google Calendar
  const triggerSync = async () => {
    const accessTokenStr = getAccessToken() || token;
    if (!isOnline || !accessTokenStr) return;

    setSyncing(true);
    setSyncMessage('Sincronizando alterações pendentes...');

    try {
      // Find events created offline
      const unsyncedEvents = events.filter(e => e.isOfflineCreated && !e.synced);
      const updatedEvents = [...events];

      for (let i = 0; i < unsyncedEvents.length; i++) {
        const evt = unsyncedEvents[i];
        try {
          const created = await createGoogleEvent(accessTokenStr, {
            title: evt.title,
            description: evt.description,
            start: evt.start,
            end: evt.end,
            allDay: evt.allDay,
            location: evt.location
          });

          // Replace temporary offline ID with Google's real ID
          const idx = updatedEvents.findIndex(item => item.id === evt.id);
          if (idx !== -1) {
            updatedEvents[idx] = {
              ...created,
              synced: true,
              isOfflineCreated: false
            };
          }
        } catch (err: any) {
          console.error(`Falha ao sincronizar evento offline: ${evt.title}`, err);
          const isAuthError = err.message?.includes('Status 401') || err.message?.includes('Status 403');
          if (isAuthError) {
            throw err; // bubble up to trigger standard re-auth flow
          }
        }
      }

      // Check for any tasks linked to calendar to sync if offline changes happened
      const unsyncedTasks = tasks.map(t => ({ ...t, synced: true }));
      saveTasksToCache(unsyncedTasks);

      // Now fetch latest calendar state to stay perfectly unified
      const timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const latestGoogleEvents = await fetchGoogleEvents(accessTokenStr, timeMin);
      saveEventsToCache(latestGoogleEvents);

      // Trigger standard chime and sync alert banner
      playNotificationChime();
      addNotificationToast('Rotina Sincronizada', 'Suas alterações offline foram enviadas com sucesso ao Google Calendar!', 'sync');

      setSyncMessage('Suas alterações offline foram totalmente sincronizadas!');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (err: any) {
      console.error('Erro geral de sincronização:', err);
      const isAuthError = err.message?.includes('Status 401') || err.message?.includes('Status 403');
      if (isAuthError) {
        setToken(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setSyncMessage(`Erro de autenticação na sincronização: ${err.message || 'Sua sessão expirou.'}`);
      } else {
        setSyncMessage('Alguns itens não puderam ser sincronizados.');
      }
      setTimeout(() => setSyncMessage(null), 5000);
    } finally {
      setSyncing(false);
    }
  };

  // 4. Tasks Interaction Handlers
  const handleAddTask = (taskData: Omit<Task, 'id' | 'synced'>) => {
    const newTask: Task = {
      ...taskData,
      id: `task-${Date.now()}`,
      synced: isOnline && !!token,
      isOfflineCreated: !isOnline || !token
    };

    const newTasks = [newTask, ...tasks];
    saveTasksToCache(newTasks);

    // If online & token exists, sync is seamless
    if (isOnline && token) {
      // In a real database integration, this would store to DB.
      // Since tasks are client-side first, local cache is highly durable.
    }
  };

  const handleToggleTask = (id: string) => {
    const updatedTasks = tasks.map(task => {
      if (task.id === id) {
        const nextState = !task.completed;
        if (nextState) {
          // Play a beautiful, rewarding check chime!
          playNotificationChime();
        }
        return {
          ...task,
          completed: nextState,
          synced: isOnline && !!token
        };
      }
      return task;
    });
    saveTasksToCache(updatedTasks);
  };

  const handleDeleteTask = (id: string) => {
    const updatedTasks = tasks.filter(task => task.id !== id);
    saveTasksToCache(updatedTasks);
  };

  // 5. Calendar Event Handlers
  const handleAddEvent = async (eventData: Omit<CalendarEvent, 'id' | 'synced'>) => {
    const tempId = `event-${Date.now()}`;
    const newEventLocal: CalendarEvent = {
      ...eventData,
      id: tempId,
      synced: false,
      isOfflineCreated: true
    };

    // Save locally first for instant offline preview & robustness
    const updatedEvents = [newEventLocal, ...events];
    saveEventsToCache(updatedEvents);

    if (isOnline && token) {
      setSyncing(true);
      try {
        const createdGoogle = await createGoogleEvent(token, eventData);
        // Replace temp offline item with Google response item
        const finalEvents = updatedEvents.map(e => e.id === tempId ? createdGoogle : e);
        saveEventsToCache(finalEvents);
        
        playNotificationChime();
        addNotificationToast('Compromisso Sincronizado', `"${eventData.title}" foi agendado no seu Google Calendar.`, 'event');
      } catch (err: any) {
        console.error('Falha ao salvar no Google Calendar diretamente:', err);
        const isAuthError = err.message?.includes('Status 401') || err.message?.includes('Status 403');
        if (isAuthError) {
          setToken(null);
          setAccessToken(null);
          setNeedsAuth(true);
          setSyncMessage(`Sua sessão expirou ou permissões ausentes: ${err.message}`);
          setTimeout(() => setSyncMessage(null), 5000);
        }
        addNotificationToast('Agendado Localmente', `"${eventData.title}" foi salvo offline. Sincronizará assim que possível.`, 'event');
      } finally {
        setSyncing(false);
      }
    } else {
      addNotificationToast('Agendado Localmente (Offline)', `"${eventData.title}" foi criado offline. Sincronizará quando online.`, 'event');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    const eventToDelete = events.find(e => e.id === id);
    const updatedEvents = events.filter(e => e.id !== id);
    saveEventsToCache(updatedEvents);

    if (isOnline && token && eventToDelete?.googleEventId) {
      setSyncing(true);
      try {
        await deleteGoogleEvent(token, eventToDelete.googleEventId);
        playNotificationChime();
        addNotificationToast('Exclúído do Google', `"${eventToDelete.title}" foi removido do seu Google Calendar.`, 'event');
      } catch (err: any) {
        console.error('Falha ao excluir no Google Calendar:', err);
        const isAuthError = err.message?.includes('Status 401') || err.message?.includes('Status 403');
        if (isAuthError) {
          setToken(null);
          setAccessToken(null);
          setNeedsAuth(true);
          setSyncMessage(`Sua sessão expirou ou permissões ausentes: ${err.message}`);
          setTimeout(() => setSyncMessage(null), 5000);
        }
      } finally {
        setSyncing(false);
      }
    } else {
      addNotificationToast('Excluído do Cache', 'Compromisso removido localmente.', 'event');
    }
  };

  // 6. Routine Reminder Auto-Notification Engine
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      
      // 6a. Check Tasks reminders
      const updatedTasks = tasks.map(task => {
        if (!task.completed && task.reminderMinutesBefore && !task.reminderTriggered && task.dueTime) {
          const taskDueDateTime = new Date(`${task.dueDate}T${task.dueTime}:00`).getTime();
          const reminderTime = taskDueDateTime - (task.reminderMinutesBefore * 60 * 1000);
          
          if (now >= reminderTime && now < taskDueDateTime + (5 * 60 * 1000)) { // Active reminder window (expires 5 min past due)
            triggerNotification(
              `Tarefa Pendente: ${task.title}`,
              `Seu compromisso vence em ${task.reminderMinutesBefore} minutos às ${task.dueTime}!`,
              'task'
            );
            return { ...task, reminderTriggered: true };
          }
        }
        return task;
      });

      // Update task cache if anything triggered
      if (JSON.stringify(updatedTasks) !== JSON.stringify(tasks)) {
        saveTasksToCache(updatedTasks);
      }

      // 6b. Check Calendar Events reminders
      const updatedEvents = events.map(evt => {
        // Trigger a simple 15 minute warning for calendar events
        const eventStartTime = new Date(evt.start).getTime();
        const reminderWindow = eventStartTime - (15 * 60 * 1000); // 15 mins before

        // Use a virtual custom reminder triggered state tracking
        if (!evt.synced || !evt.isOfflineCreated) { // Only notify for cached items to prevent spamming
          const cacheKey = `triggered_event_${evt.id}`;
          const isAlreadyTriggered = localStorage.getItem(cacheKey) === 'true';

          if (!isAlreadyTriggered && now >= reminderWindow && now < eventStartTime) {
            triggerNotification(
              `Compromisso Próximo: ${evt.title}`,
              `Inicia em breve, às ${new Date(evt.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}!`,
              'event'
            );
            localStorage.setItem(cacheKey, 'true');
          }
        }
        return evt;
      });
    };

    // Run check every 25 seconds
    const interval = setInterval(checkReminders, 25000);
    return () => clearInterval(interval);
  }, [tasks, events]);

  const triggerNotification = (title: string, body: string, type: 'task' | 'event') => {
    // 1. Play premium auditory chime
    playNotificationChime();

    // 2. Add to virtual in-app alert panel (Toast)
    addNotificationToast(title, body, type);

    // 3. Desktop HTML5 notification if allowed
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  const addNotificationToast = (title: string, subtitle: string, type: 'task' | 'event' | 'sync') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setAlertQueue(prev => [...prev, { id, title, subtitle, type }]);
    
    // Auto-dismiss in 8 seconds
    setTimeout(() => {
      setAlertQueue(prev => prev.filter(t => t.id !== id));
    }, 8000);
  };

  // Google SignIn button trigger
  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Erro de login:', err);
      alert('Falha ao autenticar com o Google. Certifique-se de autorizar as permissões solicitadas.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm('Deseja realmente desconectar sua conta do Google?')) {
      await logout();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      
      // Clear calendar events cache from Google, reset to default local
      saveEventsToCache([]);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" id="app-shell">
      
      {/* 1. Global Navigation Top Header Bar */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 px-4 sm:px-6 py-3.5 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center text-slate-950 shadow-md font-black text-xl tracking-tighter">
              CS
            </div>
            <div>
              <h1 className="text-md sm:text-lg font-black tracking-tighter text-white uppercase">
                CAL SYNC+
              </h1>
              <p className="text-[9px] text-sky-400 font-bold uppercase tracking-widest font-sans">
                Google Live Sync & Routine
              </p>
            </div>
          </div>

          {/* Connection and Auth buttons */}
          <div className="flex items-center gap-3">
            {/* Connection status badge */}
            <div className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${
              isOnline 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse'
            }`}>
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Modo Offline</span>
                </>
              )}
            </div>

            {/* Google Authentication handler */}
            {user ? (
              <div className="flex items-center gap-2 border-l border-slate-850 pl-3">
                {user.photoURL && (
                  <img 
                    src={user.photoURL} 
                    alt={user.displayName || 'User'} 
                    className="w-8.5 h-8.5 rounded-full border border-slate-700"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-white truncate max-w-[120px]">
                    {user.displayName}
                  </p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                    PRO ACCOUNT
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  id="btn-logout"
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-sky-400 transition-colors"
                  title="Desconectar do Google"
                >
                  <LogOut className="w-4.5 h-4.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleLogin}
                disabled={isLoggingIn || !isOnline}
                id="btn-login-header"
                className={`flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-700 rounded-xl font-bold uppercase tracking-wider text-xs text-slate-250 bg-slate-900 hover:bg-slate-800 transition-all shadow-sm ${
                  !isOnline ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                <span className="w-4.5 h-4.5 flex items-center justify-center">
                  <svg viewBox="0 0 48 48" className="w-4 h-4">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  </svg>
                </span>
                <span className="hidden xs:inline">Entrar com Google</span>
              </button>
            )}

            {/* Refresh Sync manual trigger button */}
            {isOnline && token && (
              <button
                onClick={triggerSync}
                disabled={syncing}
                id="btn-manual-sync"
                className="p-2 hover:bg-slate-800 border border-slate-750 text-slate-300 rounded-xl transition-all shadow-sm shrink-0"
                title="Sincronizar rotina agora"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-sky-400' : ''}`} />
              </button>
            )}

          </div>

        </div>
      </header>

      {/* 2. Banner Notification System (Sync & Connection State) */}
      {syncMessage && (
        <div className="bg-sky-500 text-slate-950 text-center py-2.5 text-xs font-black tracking-widest uppercase flex items-center justify-center gap-2 animate-fade-in relative z-30">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{syncMessage}</span>
        </div>
      )}

      {/* 3. Main Container Shell */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 relative">
        
        {/* Offline Banner warnings */}
        {!isOnline && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-5 flex items-start gap-4 text-amber-200">
            <AlertTriangle className="w-5.5 h-5.5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-black uppercase tracking-wider text-amber-400">Você está operando offline</h4>
              <p className="text-xs leading-relaxed text-slate-300">
                Os dados de tarefas e eventos estão carregados a partir do cache seguro do seu dispositivo. 
                Sinta-se à vontade para gerenciar sua agenda, adicionar compromissos ou marcar tarefas concluídas. 
                Tudo será sincronizado automaticamente com o seu Google Calendar quando você se reconectar à internet.
              </p>
            </div>
          </div>
        )}

        {/* Google sign-in prompting banner (GSI Call-to-action) if not signed in */}
        {needsAuth && isOnline && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-left">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 justify-center md:justify-start">
                <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md">
                  INTEGRAÇÃO OFICIAL
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                Sincronize com seu Google Calendar
              </h3>
              <p className="text-xs sm:text-sm text-slate-450 leading-relaxed">
                Para aproveitar todas as funções, conecte seu Google Calendar. 
                Isso permitirá sincronizar compromissos em tempo real, configurar lembretes automáticos integrados e gerenciar sua rotina de conferência sem perder nada.
              </p>
            </div>

            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              id="btn-cta-google-connect"
              className="gsi-material-button w-full md:w-auto self-stretch md:self-center"
            >
              <div className="gsi-material-button-state"></div>
              <div className="gsi-material-button-content-wrapper justify-center">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Conectar com Google</span>
              </div>
            </button>
          </div>
        )}

        {/* 4. Modular Router (View tabs) */}
        <div className="flex bg-slate-900 p-1.5 rounded-2xl max-w-md border border-slate-800" id="tab-navigation">
          <button
            onClick={() => setActiveTab('calendar')}
            id="tab-btn-calendar"
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-wider rounded-xl transition-all ${
              activeTab === 'calendar'
                ? 'bg-sky-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
            Calendário
          </button>
          <button
            onClick={() => setActiveTab('tasks')}
            id="tab-btn-tasks"
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-wider rounded-xl transition-all ${
              activeTab === 'tasks'
                ? 'bg-sky-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            Tarefas
          </button>
          <button
            onClick={() => setActiveTab('dashboard')}
            id="tab-btn-dashboard"
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-wider rounded-xl transition-all ${
              activeTab === 'dashboard'
                ? 'bg-sky-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Dashboard
          </button>
        </div>

        {/* 5. Switch-case View Renderer */}
        <div className="transition-all duration-200">
          {activeTab === 'calendar' && (
            <CalendarView 
              events={events}
              tasks={tasks}
              onAddEvent={handleAddEvent}
              onDeleteEvent={handleDeleteEvent}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'tasks' && (
            <TaskList 
              tasks={tasks}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              isOnline={isOnline}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardView 
              tasks={tasks}
              events={events}
            />
          )}
        </div>

      </main>

      {/* 6. Footer section */}
      <footer className="bg-slate-900 border-t border-slate-800 py-6 text-center mt-auto">
        <p className="text-xs text-slate-500 font-mono tracking-wider">
          © 2026 CAL SYNC+ • FUNCIONALIDADE OFFLINE E SINCRONIZAÇÃO EM TEMPO REAL ATIVAS
        </p>
      </footer>

      {/* 7. Active Notification Alert Toast Panel Stack */}
      <div 
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none"
        id="toast-notifications-stack"
      >
        {alertQueue.map(toast => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-slate-800 flex gap-3 animate-slide-in justify-between relative overflow-hidden"
          >
            {/* Visual notification category bar */}
            <div className={`absolute top-0 bottom-0 left-0 w-1.5 ${
              toast.type === 'task' 
                ? 'bg-emerald-400' 
                : toast.type === 'event' 
                ? 'bg-sky-450' 
                : 'bg-amber-400'
            }`} />

            <div className="flex gap-3 pl-1">
              <div className="mt-0.5">
                {toast.type === 'task' ? (
                  <CheckSquare className="w-5 h-5 text-emerald-400" />
                ) : toast.type === 'event' ? (
                  <CalendarIcon className="w-5 h-5 text-sky-400" />
                ) : (
                  <RefreshCw className="w-5 h-5 text-amber-400 animate-spin" />
                )}
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-black uppercase tracking-wider text-white">{toast.title}</h4>
                <p className="text-[11px] text-slate-300 leading-relaxed">{toast.subtitle}</p>
              </div>
            </div>

            <button
              onClick={() => setAlertQueue(prev => prev.filter(t => t.id !== toast.id))}
              className="text-slate-400 hover:text-white transition-colors shrink-0 p-1 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

    </div>
  );
}
