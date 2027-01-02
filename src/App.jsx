import RecordingBar, { useRecordingFeed } from './components/RecordingBar.jsx';
import OldAppNotice from './components/OldAppNotice.jsx';
import HomeScreenNotice from './components/HomeScreenNotice.jsx';
import { useAppUpdates, UpdateNotice } from './components/AppUpdates.jsx';
import { nativeUpdates } from './lib/appUpdates.js';
import { webUpdates } from './lib/webUpdates.js';
import { currentScope, subscribeScope } from './utils/accountScope.js';
import ShownRoll from './dice/ShownRoll.jsx';
import DmChange from './components/DmChange.jsx';
import InventoryOffers from './editions/InventoryOffers.jsx';
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useTheme } from './context/ThemeContext.jsx';
import { applyTextSize } from './screens/SettingsScreen.jsx';
import { startAutoBackupScheduler, stopAutoBackupScheduler } from './utils/autoBackup.js';
import { startAutoSync } from './lib/dmSync.js';
import { useDmEdits } from './lib/dmEdits.js';
import { isConfigured } from './lib/supabase.js';
import { startVaultAutoSync } from './lib/vault.js';
import CharacterList    from './screens/CharacterList.jsx';
import PdfPreview from './editions/PdfPreview.jsx';
import EditionScreen from './editions/EditionScreen.jsx';
import { ID as OTHER_GAME } from './editions/world-of-darkness/schema.js';
import EditionSelectionScreen from './editions/EditionSelectionScreen.jsx';
import CreationMethodScreen from './editions/CreationMethodScreen.jsx';
import { createCharacterRecord } from './utils/storage.js';
import { insertCharacter } from './utils/rosterEdits.js';
import { createEditionDefaultSheet, prepareEditionSheet } from './editions/registry.js';
import SphereReference  from './screens/SphereReference.jsx';
import SpellsRituals    from './screens/SpellsRituals.jsx';
import OracleScreen     from './screens/OracleScreen.jsx';
import CassandraScreen  from './screens/CassandraScreen.jsx';
import { useTabs } from './lib/backButton.js';
import StoryScreen      from './screens/StoryScreen.jsx';
import BattlemapScreen  from './screens/BattlemapScreen.jsx';
import SettingsScreen   from './screens/SettingsScreen.jsx';
import NotebookWindow   from './notes/NotebookWindow.jsx';

// Apply stored text size immediately on load
applyTextSize(localStorage.getItem('mage_text_size') || 'normal');

const TABS = [
  { id: 'chars',     label: 'Characters', icon: '⬟' },
  { id: 'spells',    label: 'Spells',     icon: '✦'  },
  { id: 'spheres',   label: 'Spheres',    icon: '⬡' },
  { id: 'oracle',    label: 'Oracle',     icon: '⚗' },
  { id: 'cassandra', label: 'Cassandra',  icon: '⚜' },
  { id: 'story',     label: 'Chronicle',  icon: '✒' },
  { id: 'map',       label: 'Map',        icon: '⬢' },
  { id: 'settings',  label: 'Settings',   icon: '⚙' },
];

// Each tab is at least this wide, and wider if large text needs it. Wide screens share the space
// evenly; narrow screens scroll the bar sideways instead of squashing labels.
const TAB_MIN_WIDTH = 68;

function BottomNav({ active, previous, onChange }) {
  const G = useTheme();
  const barRef = useRef(null);
  // Keep the selected tab visible when it sits off-screen in a scrolled bar.
  useEffect(() => {
    const tab = barRef.current?.querySelector('[aria-current="page"]');
    tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  return (
    <nav id="mage-nav" ref={barRef} aria-label="Main" style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100,
      background: 'rgba(8,8,8,0.97)',
      backdropFilter: 'blur(12px)',
      borderTop: `1px solid ${G.goldFaint}`,
      display: 'flex',
      overflowX: 'auto', overflowY: 'hidden',
      overscrollBehaviorX: 'contain',
      scrollbarWidth: 'none',
      touchAction: 'pan-x',
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      {TABS.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            aria-current={isActive ? 'page' : undefined}
            data-back={tab.id === previous ? 'tab' : undefined}
            style={{
              flex: '1 0 auto', minWidth: TAB_MIN_WIDTH,
              background: 'transparent', border: 'none',
              padding: '8px 6px 10px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              cursor: 'pointer',
              borderTop: `2px solid ${isActive ? G.gold : 'transparent'}`,
            }}
          >
            <span style={{
              fontSize: 18, color: isActive ? G.gold : G.goldDim,
              filter: isActive ? `drop-shadow(0 0 6px ${G.gold}88)` : 'none',
              lineHeight: 1,
            }}>
              {tab.icon}
            </span>
            <span style={{
              fontFamily: 'Cinzel,serif', fontSize: 9, letterSpacing: '.06em',
              color: isActive ? G.gold : G.muted, textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export default function App() {
  const [activeTab, setActiveTab, previousTab] = useTabs('chars');
  const scope = useSyncExternalStore(subscribeScope, currentScope);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    startAutoSync();
    startVaultAutoSync().then(() => setReady(true), () => setFailed(true));
  }, []);
  if (failed) return <p role="alert">Unable to open the local account. <button onClick={() => location.reload()}>Retry</button></p>;
  if (!ready) return <p role="status">Opening characters…</p>;
  return <AccountApp key={scope.revision} activeTab={activeTab} setActiveTab={setActiveTab} previousTab={previousTab}/>;
}

function AccountApp(props) {
  useDmEdits(isConfigured() ? currentScope().uid : null);
  useRecordingFeed(isConfigured() ? currentScope().uid : null);
  const [openCharId, setOpenCharId] = useState(null);
  // The recording light stays above every screen, sheets, character creation and the notebook included.
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <RecordingBar />
      <NotebookWindow charId={openCharId}><AppContent {...props} openCharId={openCharId} setOpenCharId={setOpenCharId}/></NotebookWindow>
      <InventoryOffers />
      <DmChange />
      <ShownRoll uid={isConfigured() ? currentScope().uid : null} />
    </div>
  );
}

function AppContent({activeTab, setActiveTab, previousTab, openCharId, setOpenCharId}) {
  const updates=useAppUpdates(nativeUpdates || webUpdates);
  const G = useTheme();

  useEffect(() => {
    startAutoBackupScheduler();
    return () => stopAutoBackupScheduler();
  }, []);
  const [showCreator,  setShowCreator]  = useState(false);
  const [creationEditionId, setCreationEditionId] = useState(null);
  const [creationMethod, setCreationMethod] = useState(null);
  const [pdf, setPdf] = useState(null);
  const handlePdf = (input) => {
    setPdf(input);
    // Nothing here can read a scan, so it goes straight to the person's own AI.
    setCreationEditionId(input.source ? null : OTHER_GAME);
    setCreationMethod('pdf');
    setShowCreator(true);
  };
  const importActionRef = useRef(null);

  const handleOpenChar    = (id) => setOpenCharId(id);
  const handleCloseSheet  = ()   => setOpenCharId(null);
  const handleTabChange   = (tab) => setActiveTab(tab);
  const handleStartCreate = () => {
    setCreationEditionId(null);
    setCreationMethod(null);
    setShowCreator(true);
  };
  const handleCreationMethod = (method) => {
    if (method === 'import') {
      setShowCreator(false);
      setCreationMethod(null);
      importActionRef.current?.();
      return;
    }
    setCreationMethod(method);
  };
  const handleEditionSelect = (editionId) => {
    if (creationMethod === 'blank') {
      const prepared = prepareEditionSheet(editionId, createEditionDefaultSheet(editionId));
      const character = createCharacterRecord(prepared.sheet, { editionId, schemaVersion: prepared.schemaVersion });
      try {
        insertCharacter(character);
      } catch (error) {
        window.alert('Could not create the sheet. The roster was not overwritten. ' + error.message);
        return;
      }
      setShowCreator(false);
      setCreationMethod(null);
      setCreationEditionId(null);
      setOpenCharId(character.id);
      return;
    }
    setCreationEditionId(editionId);
  };
  const handleCreatorDone = (id) => {
    setPdf(null);
    setCreationEditionId(null);
    setCreationMethod(null);
    setShowCreator(false);
    setOpenCharId(id);
  };
  const handleCreatorCancel = () => {
    setPdf(null);
    setCreationEditionId(null);
    setCreationMethod(null);
    setShowCreator(false);
  };

  if (openCharId) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: G.bg }}>
        <EditionScreen key={openCharId} onConverted={handleOpenChar} area="renderer" charId={openCharId} onBack={handleCloseSheet} />
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: G.bg, overflow: 'hidden' }}>
      <UpdateNotice updates={updates} home={activeTab==="chars" && !showCreator && !pdf}/>
      {(activeTab === 'chars' || activeTab === 'settings') && !showCreator && !pdf &&
        <OldAppNotice channel={updates.current?.channel} />}
      {activeTab === 'chars' && !showCreator && !pdf && <HomeScreenNotice />}
      <div style={{ flex: 1, overflow: 'hidden', position: 'relative', minHeight: 0 }}>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'chars'     ? 'flex' : 'none', flexDirection: 'column', overflowY: 'auto' }}>
          <CharacterList onOpen={handleOpenChar} onStartCreate={handleStartCreate} importActionRef={importActionRef} onPreviewPdf={handlePdf} />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'spells'    ? 'flex' : 'none', flexDirection: 'column' }}>
          <SpellsRituals />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'spheres'   ? 'flex' : 'none', flexDirection: 'column' }}>
          <SphereReference />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'oracle'    ? 'flex' : 'none', flexDirection: 'column' }}>
          <OracleScreen />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'cassandra' ? 'flex' : 'none', flexDirection: 'column' }}>
          <CassandraScreen />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'story'     ? 'flex' : 'none', flexDirection: 'column' }}>
          <StoryScreen />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'map'       ? 'flex' : 'none', flexDirection: 'column' }}>
          <BattlemapScreen />
        </div>
        <div style={{ position: 'absolute', inset: 0, display: activeTab === 'settings'  ? 'flex' : 'none', flexDirection: 'column' }}>
          <SettingsScreen updates={updates} />
        </div>
      </div>

      <BottomNav active={activeTab} previous={previousTab} onChange={handleTabChange} />
      {showCreator && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 200,
          display: 'flex', flexDirection: 'column',
          background: G.bg,
        }}>
          {pdf && creationEditionId && creationEditionId !== OTHER_GAME ? (
            <PdfPreview onDone={handleCreatorDone} {...pdf} editionId={creationEditionId} onCancel={handleCreatorCancel} />
          ) : creationEditionId ? (
            <EditionScreen area="creation" editionId={creationEditionId} file={pdf?.file} onDone={handleCreatorDone} onCancel={handleCreatorCancel} />
          ) : creationMethod ? (
            <EditionSelectionScreen forPdf={!!pdf} onBack={pdf ? undefined : () => setCreationMethod(null)} onSelect={handleEditionSelect} onCancel={handleCreatorCancel} />
          ) : (
            <CreationMethodScreen onSelect={handleCreationMethod} onCancel={handleCreatorCancel} />
          )}
        </div>
      )}
    </div>
  );
}
