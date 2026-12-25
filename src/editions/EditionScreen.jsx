import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { endZoom, startPinch } from '../lib/pinch.js';
import { loadAll, normalizeCharacterRecord } from '../utils/storage.js';
import { UNCONFIRMED_EDITION_ID, resolveEditionId } from '../utils/editionMetadata.js';
import { getEdition, getEditionSchemaStatus } from './registry.js';
import DiceRoller from '../dice/DiceRoller.jsx';
import { ID as MUMMY_ID } from './mummy-the-resurrection/schema.js';
import { ID as WEREWOLF_ID } from './werewolf-the-apocalypse-2e/schema.js';
import CharacterEditionSettings from './CharacterEditionSettings.jsx';

function UnsupportedEdition({ editionId, status, onBack, onCancel }) {
  const leave = onBack || onCancel;
  const reason = !status
    ? `No registered renderer is available for edition "${editionId}". The character data has not been changed.`
    : status.status === 'future-schema'
      ? `This character uses schema version ${status.recordVersion}, but this client supports version ${status.currentVersion}. Editing is blocked to avoid overwriting newer data.`
      : status.status === 'migration-available' || status.status === 'migration-unavailable'
        ? `This character needs schema migration (${status.recordVersion} → ${status.currentVersion}) before it can be edited.`
        : status.status === 'missing-record'
          ? `This character record could not be found in local storage. It has not been opened for editing.`
          : status.status === 'invalid-schema-version'
            ? `This character has missing or invalid schema version metadata. It has not been opened for editing.`
          : status.status === 'unknown-edition'
            ? `This client does not support edition "${editionId}". The character data has not been changed.`
            : `The character record could not be loaded. The character data has not been changed.`;

  return (
    <div style={{
      minHeight: '100%', height: '100%', display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: 24, boxSizing: 'border-box',
      background: '#0b0a08', color: '#e6d9bd', fontFamily: 'Georgia,serif',
    }}>
      <div style={{ width: '100%', maxWidth: 520, border: '1px solid #92743a',
        borderRadius: 5, padding: 22, background: '#15120d' }}>
        <div style={{ color: '#d2b46a', fontFamily: 'Cinzel,serif', fontSize: 14,
          letterSpacing: '.12em', marginBottom: 12 }}>
          CHARACTER EDITING UNAVAILABLE
        </div>
        <p style={{ lineHeight: 1.5, margin: '0 0 18px' }}>{reason}</p>
        {leave && (
          <button data-back onClick={leave} style={{
            border: '1px solid #92743a', background: 'transparent', color: '#d2b46a',
            borderRadius: 3, padding: '8px 14px', cursor: 'pointer',
            fontFamily: 'Cinzel,serif', fontSize: 11,
          }}>← Back</button>
        )}
      </div>
    </div>
  );
}

export default function EditionScreen({ area, editionId, charId, onConverted, ...props }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const record = area === 'renderer' && charId
    ? normalizeCharacterRecord(loadAll()[charId], charId)
    : null;
  const resolvedEditionId = resolveEditionId(
    area === 'renderer' ? record?.editionId : (editionId || UNCONFIRMED_EDITION_ID),
  );
  const edition = getEdition(resolvedEditionId);
  const loader = area === 'renderer'
    ? edition?.renderer?.load
    : area === 'creation' ? edition?.creation?.load : null;
  const schemaStatus = area === 'renderer'
    ? record
      ? getEditionSchemaStatus(resolvedEditionId, record.schemaVersion)
      : { supported: false, status: 'missing-record', currentVersion: null }
    : null;
  const componentReady = area !== 'renderer'
    || (record && schemaStatus?.supported && schemaStatus.status === 'current');

  const pinch = area === 'renderer' && !settingsOpen && Capacitor.isNativePlatform();
  useEffect(() => pinch ? startPinch() : undefined, [pinch]);

  const Screen = useMemo(
    () => loader && componentReady ? lazy(loader) : null,
    [loader, componentReady],
  );

  if (area === 'renderer' && settingsOpen) {
    return <CharacterEditionSettings record={record} onConverted={onConverted} onBack={() => setSettingsOpen(false)} />;
  }

  if (!edition || !Screen) {
    return (
      <UnsupportedEdition
        editionId={resolvedEditionId}
        status={schemaStatus ? {
          ...schemaStatus,
          recordVersion: record?.schemaVersion,
        } : null}
        onBack={props.onBack}
        onCancel={props.onCancel}
      />
    );
  }

  return (
    <Suspense fallback={
      <div style={{
        minHeight: '100%', display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: '#0b0a08', color: '#c8a84b',
        fontFamily: 'Cinzel,serif', letterSpacing: '.16em', fontSize: 11,
      }}>LOADING EDITION…</div>
    }>
      <Screen {...props} charId={charId} editionId={resolvedEditionId} onEditionSettings={area === 'renderer' ? () => setSettingsOpen(true) : undefined} />
      {/* The dice open in the middle of the screen, which a zoomed sheet may not show. */}
      {area === 'renderer' && <div onClick={(e) => e.target.closest('.dice-open') && endZoom()}>
        <DiceRoller charId={charId} paradox={![MUMMY_ID, WEREWOLF_ID].includes(resolvedEditionId)} />
      </div>}
    </Suspense>
  );
}
