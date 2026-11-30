import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { DockStack, SiteItem } from '../types';
import { isValidHttpUrl, normalizeUrl } from '../data/siteIcons';

export interface SiteEditorTarget {
  mode: 'create' | 'edit';
  container: 'dock' | 'bookmarks' | string; // string = stackId
  site?: SiteItem;
}

interface SiteEditorModalProps {
  target: SiteEditorTarget | null;
  stacks: DockStack[];
  onClose: () => void;
  onSave: (payload: {
    container: string;
    site: Omit<SiteItem, 'id'> & { id?: string };
  }) => void;
}

export function SiteEditorModal({ target, stacks, onClose, onSave }: SiteEditorModalProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('https://');
  const [container, setContainer] = useState('dock');
  const [color, setColor] = useState('#0f766e');
  const [badge, setBadge] = useState('');
  const [icon, setIcon] = useState('');
  const [category, setCategory] = useState('常用');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    setError('');
    setContainer(target.container);
    if (target.site) {
      setName(target.site.name);
      setUrl(target.site.url);
      setColor(target.site.color || '#0f766e');
      setBadge(target.site.badge || '');
      setIcon(target.site.icon || '');
      setCategory(target.site.category || '常用');
    } else {
      setName('');
      setUrl('https://');
      setColor('#0f766e');
      setBadge('');
      setIcon('');
      setCategory('常用');
    }
  }, [target]);

  if (!target) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const normalized = normalizeUrl(url);
    if (!trimmedName) {
      setError('请填写网站名称。');
      return;
    }
    if (!isValidHttpUrl(normalized)) {
      setError('请填写有效的 http 或 https 网址。');
      return;
    }
    if (icon.trim() && !isValidHttpUrl(icon.trim())) {
      setError('自定义图标地址必须是有效的 http/https 链接，或留空自动匹配。');
      return;
    }
    onSave({
      container,
      site: {
        id: target.site?.id,
        name: trimmedName.slice(0, 32),
        url: normalized,
        color,
        badge: badge.trim().slice(0, 3) || [...trimmedName].slice(0, 2).join('').toUpperCase(),
        icon: icon.trim() || undefined,
        category: container === 'bookmarks' ? category.trim() || '未分类' : undefined,
      },
    });
    onClose();
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="glass-surface rounded-[28px] w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scroll p-5 space-y-3.5 text-xs anim-rise"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            {target.mode === 'edit' ? '编辑网站' : '添加网站'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <label className="block space-y-1">
          <span style={{ color: 'var(--glass-muted)' }}>网站名称</span>
          <input
            autoFocus
            required
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="例如：Linear"
            className="w-full h-9 px-3 rounded-xl border outline-none"
            style={{
              background: 'var(--glass-input)',
              borderColor: 'var(--surface-border)',
              color: 'var(--glass-ink)',
            }}
          />
        </label>

        <label className="block space-y-1">
          <span style={{ color: 'var(--glass-muted)' }}>网址 URL</span>
          <input
            required
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://linear.app"
            className="w-full h-9 px-3 rounded-xl border outline-none"
            style={{
              background: 'var(--glass-input)',
              borderColor: 'var(--surface-border)',
              color: 'var(--glass-ink)',
            }}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span style={{ color: 'var(--glass-muted)' }}>存放位置</span>
            <select
              disabled={target.mode === 'edit'}
              value={container}
              onChange={e => setContainer(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border outline-none"
              style={{
                background: 'var(--surface-bg)',
                borderColor: 'var(--surface-border)',
                color: 'var(--glass-ink)',
              }}
            >
              <option value="dock">底部 Dock</option>
              {stacks.map(s => (
                <option key={s.id} value={s.id}>
                  文件夹：{s.name}
                </option>
              ))}
              <option value="bookmarks">启动台 · 全部书签</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span style={{ color: 'var(--glass-muted)' }}>备用底色</span>
            <input
              type="color"
              value={color}
              onChange={e => setColor(e.target.value)}
              className="w-full h-9 p-1 rounded-xl border cursor-pointer"
              style={{
                background: 'var(--glass-input)',
                borderColor: 'var(--surface-border)',
              }}
            />
          </label>
        </div>

        {container === 'bookmarks' && (
          <label className="block space-y-1">
            <span style={{ color: 'var(--glass-muted)' }}>书签分类</span>
            <input
              value={category}
              onChange={e => setCategory(e.target.value)}
              placeholder="例如：开发、阅读、工具"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                background: 'var(--glass-input)',
                borderColor: 'var(--surface-border)',
                color: 'var(--glass-ink)',
              }}
            />
          </label>
        )}

        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span style={{ color: 'var(--glass-muted)' }}>备用简称</span>
            <input
              maxLength={3}
              value={badge}
              onChange={e => setBadge(e.target.value)}
              placeholder="自动"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                background: 'var(--glass-input)',
                borderColor: 'var(--surface-border)',
                color: 'var(--glass-ink)',
              }}
            />
          </label>
          <label className="col-span-2 block space-y-1">
            <span style={{ color: 'var(--glass-muted)' }}>图标链接（留空自动匹配）</span>
            <input
              value={icon}
              onChange={e => setIcon(e.target.value)}
              placeholder="留空自动使用本地品牌图标 / favicon"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                background: 'var(--glass-input)',
                borderColor: 'var(--surface-border)',
                color: 'var(--glass-ink)',
              }}
            />
          </label>
        </div>

        {error && <p className="text-red-400 text-[11px]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl cursor-pointer hover:bg-[var(--glass-active)]"
            style={{ background: 'var(--glass-input)' }}
          >
            取消
          </button>
          <button
            type="submit"
            className="h-9 px-4 rounded-xl font-semibold cursor-pointer hover:opacity-90"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            保存
          </button>
        </div>
      </form>
    </div>
  );
}
