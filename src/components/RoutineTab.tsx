import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { RoutineTask } from '../types';
import {
  formatTime12h,
  getRoutineTodayISO,
  getTaskStatus,
} from '../utils';

interface RoutineTabProps {
  tasks: RoutineTask[];
  routineLogs: Record<string, string[]>;
  onToggleTask: (dateStr: string, taskId: string) => void;
  onSaveTask: (payload: {
    id?: string;
    name: string;
    startTime: string;
    endTime: string;
  }) => void;
  onDeleteTask: (task: RoutineTask) => void;
  onResetDefaults: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const RoutineTab: React.FC<RoutineTabProps> = ({
  tasks,
  routineLogs,
  onToggleTask,
  onSaveTask,
  onDeleteTask,
  onResetDefaults,
  onNotify,
}) => {
  const [selectedDate, setSelectedDate] = useState(getRoutineTodayISO);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('06:30');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const completedIds = useMemo(
    () => routineLogs[selectedDate] ?? [],
    [routineLogs, selectedDate]
  );

  const doneCount = useMemo(
    () => tasks.filter((t) => completedIds.includes(t.id)).length,
    [tasks, completedIds]
  );

  const totalCount = tasks.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('इस ब्राउज़र में नोटिफिकेशन उपलब्ध नहीं है', 'info');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        onNotify('अलर्ट चालू हो गए हैं');
      } else {
        onNotify('ब्राउज़र सेटिंग्स से नोटिफिकेशन अनुमति दें', 'info');
      }
    } catch {
      onNotify('नोटिफिकेशन चालू नहीं हो सके', 'error');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setStartTime('06:00');
    setEndTime('06:30');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('कृपया काम का नाम लिखें', 'error');
      return;
    }
    onSaveTask({
      id: editingId ?? undefined,
      name: name.trim(),
      startTime,
      endTime,
    });
    onNotify(editingId ? 'काम अपडेट हो गया' : 'नया काम जुड़ गया');
    resetForm();
  };

  const handleStartEdit = (task: RoutineTask) => {
    setEditingId(task.id);
    setName(task.name);
    setStartTime(task.startTime);
    setEndTime(task.endTime);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-view">
      {/* Main Schedule List */}
      <div className="lg:col-span-8 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              प्रतिदिन का काम (दिनचर्या)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              3:30 AM – 3:30 AM · {totalCount} निर्धारित काम
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                notifPerm === 'granted'
                  ? 'bg-[#ebf3ec] text-[#1b5e20] border border-green-200'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              {notifPerm === 'granted' ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
              <span>
                {notifPerm === 'granted' ? 'अलर्ट चालू' : 'अलर्ट चालू करें'}
              </span>
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
              title="डिफ़ॉल्ट 15 काम रीस्टोर करें"
              aria-label="डिफ़ॉल्ट काम रीस्टोर करें"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Date Selector & Progress */}
        <div className="rounded-xl bg-[#f4f6f4] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[40px] bg-white border border-[#e2e7e2] rounded-lg px-3 text-sm font-semibold text-slate-900 outline-none focus:border-[#1b5e20]"
              />
              {selectedDate !== getRoutineTodayISO() && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(getRoutineTodayISO())}
                  className="min-h-[40px] px-3 rounded-lg bg-white border border-[#e2e7e2] text-xs font-semibold text-[#1b5e20]"
                >
                  आज
                </button>
              )}
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-[#1b5e20] tabular-nums">
                {doneCount}/{totalCount} पूरे ({pct}%)
              </div>
              <div className="text-[11px] text-slate-500">
                तारीख के अनुसार स्वतः सेव
              </div>
            </div>
          </div>
          <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-[#e2e7e2]">
            <div
              className="h-full bg-[#1b5e20] rounded-full transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
        </div>

        {/* Task Rows */}
        <div className="divide-y divide-slate-100">
          {tasks.map((task, idx) => {
            const status = getTaskStatus(task, selectedDate, completedIds);
            const isDone = status === 'done';
            return (
              <div
                key={task.id}
                className="py-3 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(selectedDate, task.id)}
                  className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
                    isDone
                      ? 'bg-[#1b5e20] border-[#1b5e20] text-white'
                      : 'bg-white border-slate-300 text-transparent hover:border-[#1b5e20]'
                  }`}
                  aria-label={isDone ? 'अधूरा चिह्नित करें' : 'पूरा चिह्नित करें'}
                >
                  <Check className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => onToggleTask(selectedDate, task.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div
                    className={`text-sm font-semibold leading-snug ${
                      isDone ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {idx + 1}. {task.name}
                  </div>
                  <div className="text-xs mt-0.5 flex items-center flex-wrap gap-x-1.5 tabular-nums">
                    <span className="text-slate-500">
                      {formatTime12h(task.startTime)} –{' '}
                      {formatTime12h(task.endTime)}
                    </span>
                    {status === 'active' && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-[#1b5e20]">
                          अभी का समय
                        </span>
                      </>
                    )}
                    {status === 'overdue' && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-amber-700">
                          समय निकल गया
                        </span>
                      </>
                    )}
                    {isDone && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-medium text-emerald-700">
                          पूरा हुआ
                        </span>
                      </>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(task)}
                    className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors"
                    aria-label="एडिट करें"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                    aria-label="हटाएं"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Task Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4 lg:sticky lg:top-6"
      >
        <h3 className="text-base font-bold text-slate-900">
          {editingId ? 'काम एडिट करें' : 'नया काम जोड़ें'}
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              काम का नाम
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="जैसे: ग्राहकों को कॉल"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                शुरू समय
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                ख़त्म समय
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] active:scale-[0.98] transition-all"
          >
            {editingId ? 'अपडेट करें' : 'काम सेव करें'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[46px] px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              रद्द
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
