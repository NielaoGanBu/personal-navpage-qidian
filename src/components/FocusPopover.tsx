import { useState } from 'react';
import { Check, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import type { TodoItem } from '../types';
import { getPopoverPosition } from './DockStackPopover';

interface FocusPopoverProps {
  anchorRect: DOMRect;
  todos: TodoItem[];
  note: string;
  pomoLeft: number;
  pomoRunning: boolean;
  onTogglePomo: () => void;
  onResetPomo: () => void;
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onChangeNote: (val: string) => void;
}

export function FocusPopover({
  anchorRect,
  todos,
  note,
  pomoLeft,
  pomoRunning,
  onTogglePomo,
  onResetPomo,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onChangeNote,
}: FocusPopoverProps) {
  const [draftTodo, setDraftTodo] = useState('');
  const mm = String(Math.floor(pomoLeft / 60)).padStart(2, '0');
  const ss = String(pomoLeft % 60).padStart(2, '0');
  const doneCount = todos.filter(t => t.done).length;

  return (
    <div
      style={getPopoverPosition(anchorRect, 344)}
      onClick={e => e.stopPropagation()}
      className="fixed z-40 glass-surface rounded-[26px] p-4 space-y-4 text-xs anim-rise overflow-y-auto custom-scroll"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold">专注浮窗</span>
        <span className="text-[11px]" style={{ color: 'var(--glass-faint)' }}>
          按需呼出 · 用完即收
        </span>
      </div>

      {/* Pomodoro */}
      <div
        className="p-3 rounded-2xl flex items-center justify-between"
        style={{ background: 'var(--glass-input)', border: '1px solid var(--surface-border)' }}
      >
        <div>
          <div className="text-[11px]" style={{ color: 'var(--glass-muted)' }}>
            番茄计时
          </div>
          <div className="text-xl font-semibold tabular-nums mt-0.5">
            {mm}:{ss}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePomo}
            className="h-8 px-3 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-90"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {pomoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {pomoRunning ? '暂停' : '开始'}
          </button>
          <button
            type="button"
            onClick={onResetPomo}
            aria-label="重置计时器"
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-hover)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Todos */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium" style={{ color: 'var(--glass-muted)' }}>
            今日待办
          </span>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--glass-faint)' }}>
            {doneCount}/{todos.length}
          </span>
        </div>

        <div className="space-y-1 max-h-36 overflow-y-auto custom-scroll">
          {todos.map(item => (
            <div
              key={item.id}
              className="group flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-[var(--glass-hover)]"
            >
              <button
                type="button"
                onClick={() => onToggleTodo(item.id)}
                className="w-4 h-4 rounded-md border flex items-center justify-center shrink-0 cursor-pointer"
                style={{
                  borderColor: item.done ? 'var(--accent)' : 'var(--glass-border)',
                  background: item.done ? 'var(--accent)' : 'transparent',
                  color: 'var(--accent-ink)',
                }}
              >
                {item.done && <Check className="w-3 h-3" />}
              </button>
              <span className={`flex-1 min-w-0 truncate ${item.done ? 'line-through opacity-45' : ''}`}>
                {item.text}
              </span>
              <button
                type="button"
                onClick={() => onDeleteTodo(item.id)}
                className="opacity-0 group-hover:opacity-75 hover:opacity-100 p-0.5 cursor-pointer"
                aria-label="删除待办"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            const val = draftTodo.trim();
            if (!val) return;
            onAddTodo(val);
            setDraftTodo('');
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={draftTodo}
            onChange={e => setDraftTodo(e.target.value)}
            placeholder="添加待办，回车确认..."
            className="flex-1 h-8 px-2.5 rounded-xl border outline-none text-xs placeholder:text-[var(--glass-faint)]"
            style={{
              background: 'var(--glass-input)',
              borderColor: 'var(--surface-border)',
              color: 'var(--glass-ink)',
            }}
          />
          <button
            type="submit"
            aria-label="添加待办"
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-hover)' }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Scratchpad */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium" style={{ color: 'var(--glass-muted)' }}>
          速记便签
        </span>
        <textarea
          rows={3}
          value={note}
          onChange={e => onChangeNote(e.target.value)}
          placeholder="随手记一条灵感、命令或临时文本..."
          className="w-full p-2.5 rounded-xl border outline-none resize-none text-xs leading-relaxed custom-scroll placeholder:text-[var(--glass-faint)]"
          style={{
            background: 'var(--glass-input)',
            borderColor: 'var(--surface-border)',
            color: 'var(--glass-ink)',
          }}
        />
      </div>
    </div>
  );
}
