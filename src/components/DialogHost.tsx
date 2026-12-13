import { useEffect, useRef, useState } from 'react';
import { Dialog } from './ui';
import { useDialogs, closeDialog } from '../lib/dialogs';
import { asHref, linkLabel } from '../lib/linkText';

const fieldStyle = { width: '100%', height: 32, border: '1px solid var(--border)', borderRadius: 7, padding: '0 8px', background: 'var(--bg-input)' } as const;
const labelStyle = { display: 'block', fontSize: '0.88em', color: 'var(--text-muted)', marginBottom: 4 } as const;

/** Add link: the words shown and the link. Each fills the other while it is empty, or while it still holds what was filled in for it. */
function LinkDialog({ title, start, confirmLabel }: { title: string; start: string; confirmLabel: string }) {
  const first = JSON.parse(start) as { text?: string; href?: string };
  const [text, setText] = useState(first.text || '');
  const [href, setHref] = useState(first.href || '');
  // The words follow the link until you type your own.
  const [textFollows, setTextFollows] = useState(!first.text);
  const textRef = useRef<HTMLInputElement>(null);
  const hrefRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Straight to whichever box still needs something: the link first.
    const target = !first.href || first.href === 'https://' ? hrefRef.current : !first.text ? textRef.current : hrefRef.current;
    setTimeout(() => target?.select(), 30);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const changeHref = (v: string) => {
    setHref(v);
    if (textFollows) setText(v && v !== 'https://' ? linkLabel(v) : '');
  };
  const changeText = (v: string) => {
    setText(v);
    setTextFollows(!v);
    // Typing or pasting an address as the words fills the link too, while it is empty.
    const h = asHref(v);
    if (h && (!href || href === 'https://')) setHref(h);
  };
  const ok = () => closeDialog(JSON.stringify({ text: text.trim(), href: href.trim() }));
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } };
  return (
    <Dialog
      title={title}
      onClose={() => closeDialog(null)}
      actions={<>
        <button className="btn" onClick={() => closeDialog(null)}>Cancel</button>
        <button className="btn primary" onClick={ok}>{confirmLabel}</button>
      </>}
    >
      <label htmlFor="link-text" style={labelStyle}>Text to show</label>
      <input id="link-text" ref={textRef} value={text} placeholder="The words people click" onChange={(e) => changeText(e.target.value)} onKeyDown={enter} style={{ ...fieldStyle, marginBottom: 10 }} />
      <label htmlFor="link-href" style={labelStyle}>Link</label>
      <input id="link-href" ref={hrefRef} value={href} placeholder="A web or email address" onChange={(e) => changeHref(e.target.value)} onKeyDown={enter} style={fieldStyle} />
      <p style={{ marginTop: 8, marginBottom: 0, fontSize: '0.88em', color: 'var(--text-muted)' }}>Leave Link empty to take the link off and keep the words.</p>
    </Dialog>
  );
}

export function DialogHost() {
  const pending = useDialogs((s) => s.pending);
  const [value, setValue] = useState('');
  const [optOut, setOptOut] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setOptOut(false);
    setTicked((pending?.options || []).filter((o) => o.checked).map((o) => o.id));
    if (pending?.kind === 'text') {
      setValue(pending.value || '');
      setTimeout(() => inputRef.current?.select(), 30);
    }
  }, [pending]);
  if (!pending) return null;
  if (pending.kind === 'keep') {
    const pick = (c: string) => closeDialog(c === 'cancel' ? 'cancel' : optOut ? `${c}+remember` : c);
    return (
      <Dialog
        title={pending.title}
        onClose={() => pick('cancel')}
        actions={<>
          <button className="btn" onClick={() => pick('cancel')}>Keep editing</button>
          <button className="btn" onClick={() => pick('discard')}>Close without saving</button>
          <button className="btn primary" onClick={() => pick('save')}>Save draft and close</button>
        </>}
      >
        {pending.message && <p>{pending.message}</p>}
        <label className="check" style={{ marginTop: 6 }}>
          <input id="dialog-remember" type="checkbox" checked={optOut} onChange={(e) => setOptOut(e.target.checked)} />
          <span>Remember my choice. You can change it in Settings.</span>
        </label>
      </Dialog>
    );
  }
  if (pending.kind === 'pick') {
    const opts = pending.options || [];
    const ids = opts.filter((o) => ticked.includes(o.id)).map((o) => o.id);
    const flip = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
    return (
      <Dialog
        title={pending.title}
        onClose={() => closeDialog(null)}
        actions={<>
          <button className="btn" onClick={() => closeDialog(null)}>{pending.cancelLabel || 'Cancel'}</button>
          <span className="grow" />
          <button className="btn danger-fill" disabled={!ids.length} onClick={() => closeDialog(JSON.stringify(ids))}>{pending.pickLabel?.(ids) || 'OK'}</button>
        </>}
      >
        <p className="pick-msg">
          {pending.message}
          {ids.length < opts.length && <> <button className="link-btn" onClick={() => setTicked(opts.map((o) => o.id))}>Select all</button></>}
        </p>
        <div className="pick-list">
          {opts.map((o) => (
            <label key={o.id} className="check pick-row">
              <input type="checkbox" checked={ticked.includes(o.id)} onChange={() => flip(o.id)} />
              {o.dot && <span className="dot" style={{ background: o.dot }} aria-hidden="true" />}
              <span>{o.label}{o.note && <span className="muted"> ({o.note})</span>}</span>
            </label>
          ))}
        </div>
      </Dialog>
    );
  }
  if (pending.kind === 'link') return <LinkDialog key={pending.value} title={pending.title} start={pending.value || '{}'} confirmLabel={pending.confirmLabel} />;
  if (pending.kind === 'choice') {
    const list = pending.choices || [];
    const main = list.find((c) => c.primary) || list[list.length - 1];
    return (
      <Dialog
        title={pending.title}
        wide={list.length >= 3 || list.reduce((n, c) => n + c.label.length, 0) > 36}
        onClose={() => closeDialog(null)}
        actions={<>
          <button className="btn" onClick={() => closeDialog(null)}>{pending.cancelLabel || 'Cancel'}</button>
          <span className="grow" />
          {list.map((c) => <button key={c.id} className={`btn ${c === main ? (c.danger ? 'danger-fill' : 'primary') : c.danger ? 'danger' : ''}`} onClick={() => closeDialog(c.id)}>{c.label}</button>)}
        </>}
      >
        {pending.message && <p style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{pending.message}</p>}
      </Dialog>
    );
  }
  const ok = () => {
    if (optOut) pending.onOptOut?.();
    closeDialog(pending.kind === 'text' ? value : true);
  };
  return (
    <Dialog
      title={pending.title}
      onClose={() => closeDialog(pending.kind === 'text' ? null : false)}
      actions={<>
        <button className="btn" onClick={() => closeDialog(pending.kind === 'text' ? null : false)}>{pending.cancelLabel || 'Cancel'}</button>
        <button className="btn primary" onClick={ok}>{pending.confirmLabel}</button>
      </>}
    >
      {pending.message && <p style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{pending.message}</p>}
      {pending.onOptOut && (
        <label className="check" style={{ marginTop: 6 }}>
          <input id="dialog-optout" type="checkbox" checked={optOut} onChange={(e) => setOptOut(e.target.checked)} />
          <span>{pending.optOutLabel || 'Don\'t warn me about this again'}</span>
        </label>
      )}
      {pending.kind === 'text' && (
        <input
          id="dialog-text"
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } }}
          style={{ width: '100%', height: 32, border: '1px solid var(--border)', borderRadius: 7, padding: '0 8px', background: 'var(--bg-input)' }}
        />
      )}
    </Dialog>
  );
}
