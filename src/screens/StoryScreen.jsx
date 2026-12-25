import { accountKey } from '../utils/accountScope.js';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { isConfigured } from '../lib/supabase.js';
import {
  getUser, listMySessions, subscribeSessions,
  createStoryPage,
  updateStoryPageTitle, deleteStoryPage, subscribeStoryPages,
} from '../lib/dmSync.js';
import { useChapterSaver } from '../components/useChapterSaver.js';
import { mergeRow } from '../lib/chapterSaver.js';
import { exportChronicle } from '../lib/chronicleExport.js';
import { readChapters } from '../lib/storyStore.js';
import { TypingStatus, useTypingLock } from '../components/TypingStatus.jsx';
import TranscriptPanel, { ChronicleSwitch } from '../components/TranscriptPanel.jsx';
import DiceLogPanel from '../dice/DiceLogPanel.jsx';
import RelationsPanel from '../components/RelationsPanel.jsx';
import TrashedChaptersModal from '../components/TrashedChaptersModal.jsx';
import { Toast } from '../components/SharedUI.jsx';

const LAST_SESSION_KEY = 'mage_story_last_session';

const byPos = (a, b) =>
  (a.position - b.position) ||
  String(a.created_at || '').localeCompare(String(b.created_at || '')) ||
  String(a.id).localeCompare(String(b.id));

export default function StoryScreen() {
  const G = useTheme();
  const [user,      setUser]      = useState(null);
  const [sessions,  setSessions]  = useState([]);
  const [sessionId, setSessionId] = useState(localStorage.getItem(accountKey(LAST_SESSION_KEY)) || '');
  const [pages,     setPages]     = useState([]);
  const [activeId,  setActiveId]  = useState(null);
  const [err,       setErr]       = useState('');
  const [renaming,  setRenaming]  = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [view,      setView]      = useState('chapters');
  const [trashTick, setTrashTick] = useState(0);  // bumped after restore
  const [toast,     setToast]     = useState('');
  const [exporting, setExporting] = useState(false);

  const sessionRef = useRef(sessionId);
  sessionRef.current = sessionId;

  const session = sessions.find((s) => s.id === sessionId) || null;
  const isDM    = session && user && session.dm_id === user.id;
  const active  = pages.find((p) => p.id === activeId) || null;

  // ── Auth + session list ──────────────────────────────────────────────
  useEffect(() => { (async () => setUser(await getUser().catch(() => null)))(); }, []);

  useEffect(() => {
    if (!user) { setSessions([]); return; }
    let cancelled = false;
    const refresh = async () => {
      try {
        const list = await listMySessions();
        if (cancelled) return;
        setSessions(list);
        if (!list.length) setSessionId('');
      } catch (e) { if (!cancelled) setErr(e.message); }
    };
    refresh();
    const unsub = subscribeSessions(refresh);
    return () => { cancelled = true; unsub(); };
  }, [user?.id]);

  useEffect(() => {
    if (!sessions.length) return;
    if (!sessions.find((s) => s.id === sessionId)) setSessionId(sessions[0].id);
  }, [sessions]);

  // ── Page state helpers ───────────────────────────────────────────────
  const upsertPage = (row) => setPages((prev) => {
    const i = prev.findIndex((p) => p.id === row.id);
    if (i === -1) return [...prev, row].sort(byPos);
    const next = [...prev];
    next[i] = { ...next[i], ...row };
    return next.sort(byPos);
  });

  const patchActiveContent = (content) =>
    setPages((prev) => prev.map((p) => (p.id === activeId ? { ...p, content } : p)));

  // ── Saving ───────────────────────────────────────────────────────────
  // Server rows go through here so they never replace unsaved text.
  const applyRow = (row) => setPages((prev) => {
    const page = prev.find((p) => p.id === row.id);
    return [...prev.filter((p) => p.id !== row.id), mergeRow(page, row, saver.textOf(row.id))].sort(byPos);
  });

  const refresh = async () => {
    try {
      const rows = await readChapters(sessionId);
      if (sessionRef.current !== sessionId) return;
      setPages((prev) => rows.map((row) =>
        mergeRow(prev.find((p) => p.id === row.id), row, saver.textOf(row.id))).sort(byPos));
      setErr('');
    } catch { /* Offline. The next save or reconnect tries again. */ }
  };

  const saver = useChapterSaver(sessionId, user?.id, {
    onSaved: applyRow,
    onRefresh: refresh,
    onRecovered: (copy, from) => {
      applyRow(copy);
      setActiveId((cur) => (cur === from ? copy.id : cur));
      refresh();
      toast2(`This chapter changed elsewhere. Your text is safe in "${copy.title}".`, 6000);
    },
  });

  // Two people started at once and this device gave way. Show the other
  // person's text in place of the first few keystrokes typed here.
  const typing = useTypingLock(sessionId, user, (pageId) => {
    if (!saver.giveWay(pageId)) return;
    setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, updated_at: '' } : p)));
    refresh();
  });
  const typist = activeId ? typing.holder(activeId) : null;

  // ── Load + subscribe per session ─────────────────────────────────────
  useEffect(() => {
    // Wait for the user: unsaved text on this device is stored per account.
    if (!sessionId || !user) { setPages([]); setActiveId(null); return; }
    localStorage.setItem(accountKey(LAST_SESSION_KEY), sessionId);

    let cancelled = false;
    setPages([]); setErr('');
    (async () => {
      try {
        const rows = await readChapters(sessionId);
        if (cancelled) return;
        const sorted = rows.map((row) => mergeRow(undefined, row, saver.textOf(row.id))).sort(byPos);
        setPages(sorted);
        setActiveId((cur) => (sorted.find((p) => p.id === cur) ? cur : (sorted[0]?.id || null)));
      } catch (e) {
        if (!cancelled) { setErr(e.message); }
      }
    })();

    const unsub = subscribeStoryPages(sessionId, (payload) => {
      const { eventType, new: row, old } = payload;
      if (eventType === 'DELETE') {
        const goneId = old?.id;
        if (!goneId) return;
        setPages((prev) => prev.filter((p) => p.id !== goneId));
        setActiveId((cur) => (cur === goneId ? null : cur));
        setTrashTick((t) => t + 1);   // a permanent purge happened — refresh trash if open
        return;
      }
      if (!row) return;
      // Soft delete: row still exists, but deleted_at is now set. Treat as
      // removal from the active list; the row is still recoverable via Trash.
      if (row.deleted_at) {
        // Text still being written here is about to be recovered. Stay with it.
        if (saver.textOf(row.id) !== null) return;
        setPages((prev) => prev.filter((p) => p.id !== row.id));
        setActiveId((cur) => (cur === row.id ? null : cur));
        setTrashTick((t) => t + 1);
        return;
      }
      applyRow(row);
    });

    return () => { cancelled = true; unsub(); };
  }, [sessionId, user?.id]);

  // Fall back to the first chapter when the active page no longer exists, or
  // when the first chapter arrives live in an empty chronicle.
  useEffect(() => {
    if (!pages.some((p) => p.id === activeId)) {
      setActiveId(pages[0]?.id || null);
    }
  }, [pages, activeId]);

  // ── Actions ──────────────────────────────────────────────────────────
  const selectPage = (id) => {
    if (id === activeId) return;
    saver.flush();
    setRenaming(false);
    setActiveId(id);
  };

  const onContentChange = (e) => {
    if (!active || !user || !typing.typed(activeId)) return;
    const v = e.target.value;
    patchActiveContent(v);
    saver.edit(active, v);
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      await saver.flush();
      // Offline, export what is on this device.
      const rows = await readChapters(sessionId).catch(() => pages);
      const chapters = rows.map((row) => ({ ...row, content: saver.textOf(row.id) ?? row.content }));
      toast2(await exportChronicle(session?.name, chapters), 5000);
    } catch (e) { setErr(e.message); }
    setExporting(false);
  };

  const addChapter = async () => {
    setErr('');
    try {
      const maxPos = pages.reduce((m, p) => Math.max(m, p.position || 0), -1);
      const row = await createStoryPage(sessionId, `Chapter ${pages.length + 1}`, maxPos + 1);
      upsertPage(row);
      selectPage(row.id);
      setRenaming(true);
    } catch (e) { setErr(e.message); }
  };

  const commitRename = async (title) => {
    setRenaming(false);
    const t = (title || '').trim();
    if (!active || !t || t === active.title) return;
    upsertPage({ id: active.id, title: t });
    try { await updateStoryPageTitle(active.id, t); }
    catch (e) { setErr(e.message); }
  };

  const toast2 = (msg, ms = 3000) => { setToast(msg); setTimeout(() => setToast(''), ms); };

  const removeChapter = async () => {
    if (!active) return;
    const canDelete = isDM || active.created_by === user.id;
    if (!canDelete) { setErr('Only the chapter author or the DM can delete this chapter.'); return; }
    if (!window.confirm(`Move "${active.title}" to Trash? You can restore it from the 🗑 Trash button.`)) return;
    const goneId = active.id;
    await saver.flush();
    if (saver.textOf(goneId) !== null) { setErr('This chapter has text that is not saved yet. Try again once you are online.'); return; }
    setPages((prev) => prev.filter((p) => p.id !== goneId));
    try {
      await deleteStoryPage(goneId);
      toast2('Moved to Trash — restore from 🗑', 3500);
    } catch (e) { setErr(e.message); }
  };

  // ── Gates ────────────────────────────────────────────────────────────
  if (!isConfigured()) {
    return <Gate G={G} msg={<>Cloud sync isn't configured in this build, so the shared chronicle is unavailable. The DM Sync section in Settings explains how to enable it.</>} />;
  }
  if (!user) {
    return <Gate G={G} msg={<>Sign in from <strong style={{ color: G.gold }}>Settings → DM Sync</strong> to read and write the shared chronicle for your campaigns.</>} />;
  }
  if (!sessions.length) {
    return <Gate G={G} msg={<>You're not in any chronicles yet. Join one from <strong style={{ color: G.gold }}>Settings → DM Sync</strong> with an invite code.</>} />;
  }

  const savedLabel =
    saver.status === 'saving' ? 'Saving…' :
    saver.status === 'error'  ? 'Not saved online yet. Kept on this device, retrying…' :
    saver.at                  ? `Saved ${saver.at.toLocaleTimeString()}` :
    active?.updated_at  ? `Last edit ${new Date(active.updated_at).toLocaleString()}` :
                          '';

  const canDeleteActive = active && (isDM || active.created_by === user.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: G.bg, color: G.text, paddingBottom: 60 }}>
      {/* Header: title + session picker */}
      <div style={{ padding: '14px 14px 6px', borderBottom: `1px solid ${G.goldFaint}` }}>
        <div style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 16, color: G.gold, letterSpacing: '.1em', marginBottom: 8 }}>
          The Chronicle
        </div>
        <select
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          style={{
            width: '100%', background: G.surface, border: `1px solid ${G.border}`,
            color: G.text, fontFamily: 'EB Garamond,serif', fontSize: 13,
            padding: '7px 9px', borderRadius: 2, boxSizing: 'border-box',
          }}
        >
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>{s.name}{s.dm_id === user.id ? '  (DM)' : ''}</option>
          ))}
        </select>
        <div style={{ marginTop: 8 }}><ChronicleSwitch more={[['dice', 'Dice']]} value={view} onChange={(v) => { saver.flush(); setView(v); }} /></div>
      </div>

      {view === 'dice' ? <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 14 }}>
        <DiceLogPanel key={sessionId} sessionId={sessionId} dmId={session?.dm_id} empty="The DM has not rolled for everyone yet. Public rolls show here." />
      </div> : view === 'relations' ? <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 14 }}>
        <RelationsPanel key={sessionId} sessionId={sessionId} />
      </div> : view === 'transcripts' ? <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <TranscriptPanel key={sessionId} sessionId={sessionId} sessionName={session?.name} isDM={isDM} userId={user.id} />
      </div> : <>
      {/* Chapter sub-tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderBottom: `1px solid ${G.goldFaint}`, overflowX: 'auto' }}>
        {pages.map((p) => {
          const on = p.id === activeId;
          return (
            <button
              key={p.id}
              onClick={() => selectPage(p.id)}
              onDoubleClick={() => { if (on) setRenaming(true); }}
              style={{
                flexShrink: 0, fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.08em',
                padding: '6px 12px', borderRadius: 3, cursor: 'pointer', whiteSpace: 'nowrap',
                border: `1px solid ${on ? G.gold : G.border}`,
                background: on ? G.goldFaint : 'transparent',
                color: on ? G.gold : G.muted,
              }}
              title="Tap to open · double-tap to rename"
            >
              {p.title || 'Untitled'}
            </button>
          );
        })}
        <button
          onClick={addChapter}
          title="Add a chapter"
          style={{
            flexShrink: 0, fontFamily: 'Cinzel,serif', fontSize: 14, lineHeight: 1,
            padding: '5px 11px', borderRadius: 3, cursor: 'pointer',
            border: `1px dashed ${G.gold}66`, background: 'transparent', color: G.goldDim,
          }}
        >+</button>
        <button
          onClick={() => setShowTrash(true)}
          title="Restore deleted chapters"
          style={{
            flexShrink: 0, fontFamily: 'Cinzel,serif', fontSize: 12, lineHeight: 1,
            padding: '5px 10px', borderRadius: 3, cursor: 'pointer',
            border: `1px solid ${G.gold}33`, background: 'transparent', color: G.goldDim,
          }}
        >🗑</button>
        <button
          onClick={exportAll}
          disabled={exporting || !pages.length}
          title="Export every chapter as a Word document"
          style={{
            flexShrink: 0, fontFamily: 'Cinzel,serif', fontSize: 10, letterSpacing: '.08em',
            padding: '6px 10px', borderRadius: 3, cursor: 'pointer', opacity: pages.length ? 1 : 0.5,
            border: `1px solid ${G.gold}66`, background: 'transparent', color: G.gold,
          }}
        >{exporting ? 'EXPORTING…' : '⭳ EXPORT'}</button>
      </div>

      {/* Active-chapter toolbar */}
      {active && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', minHeight: 30 }}>
          {renaming ? (
            <input
              autoFocus
              defaultValue={active.title}
              onBlur={(e) => commitRename(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenaming(false); }}
              style={{
                flex: 1, background: G.surface, border: `1px solid ${G.gold}66`, color: G.text,
                fontFamily: 'Cinzel,serif', fontSize: 12, padding: '4px 8px', borderRadius: 2, boxSizing: 'border-box',
              }}
            />
          ) : (
            <div
              onClick={() => setRenaming(true)}
              style={{ flex: 1, fontFamily: 'Cinzel,serif', fontSize: 12, color: G.gold, cursor: 'text', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title="Tap to rename"
            >
              {active.title || 'Untitled'} <span style={{ color: G.muted, fontSize: 10 }}>✎</span>
            </div>
          )}
          {canDeleteActive && !renaming && (
            <button
              onClick={removeChapter}
              style={{
                flexShrink: 0, fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.12em',
                border: `1px solid ${G.red}88`, borderRadius: 3, background: 'transparent',
                color: G.red, padding: '5px 9px', cursor: 'pointer',
              }}
            >✕ DELETE</button>
          )}
        </div>
      )}

      {/* Status line */}
      <div style={{ fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.15em', color: err || saver.status === 'error' ? G.red : G.muted, padding: '0 14px 4px', minHeight: 12 }}>
        {err || savedLabel}
      </div>

      {active && <div style={{ padding: '2px 14px 4px' }}><TypingStatus online={typing.online} holder={typist} /></div>}

      {/* Editor / empty state */}
      {active ? (
        <textarea
          key={active.id}
          value={active.content || ''}
          onChange={onContentChange}
          readOnly={!!typist}
          aria-busy={!!typist}
          placeholder="The tale unwritten…"
          style={{
            flex: 1, minHeight: 160, background: 'transparent', border: 'none', outline: 'none',
            color: G.text, fontFamily: 'EB Garamond,serif', fontSize: 15, lineHeight: 1.65,
            padding: '10px 16px 16px', resize: 'none', boxSizing: 'border-box',
          }}
        />
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center' }}>
          <div style={{ color: G.muted, fontStyle: 'italic', fontSize: 14 }}>
            No chapters yet. Start the chronicle with its first chapter.
          </div>
          <button
            onClick={addChapter}
            style={{
              fontFamily: 'Cinzel,serif', fontSize: 11, letterSpacing: '.15em',
              border: `1px solid ${G.gold}`, borderRadius: 3, background: 'transparent',
              color: G.gold, padding: '10px 18px', cursor: 'pointer',
            }}
          >+ ADD CHAPTER</button>
        </div>
      )}
      </>}

      {showTrash && (
        <TrashedChaptersModal
          key={trashTick}
          sessionId={sessionId}
          isDM={isDM}
          onClose={() => setShowTrash(false)}
          onToast={toast2}
        />
      )}

      <Toast msg={toast} />
    </div>
  );
}

function Gate({ G, msg }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: 20, background: G.bg, color: G.text, minHeight: '100%' }}>
      <div style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 16, color: G.gold, letterSpacing: '.1em', marginBottom: 14, textAlign: 'center' }}>
        The Chronicle
      </div>
      <p style={{ fontSize: 13, color: G.muted, lineHeight: 1.7, textAlign: 'center' }}>{msg}</p>
    </div>
  );
}
