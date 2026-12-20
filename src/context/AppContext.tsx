import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import {
  AnswerRecord,
  ConceptNode,
  DrillType,
  FavoriteEntry,
  FormulaEntry,
  FormulaProgress,
  PersonalNote,
  ReviewSchedule,
} from '../types/formula';
import {
  computeQualityScore,
  updateFormulaProgressFromAnswer,
  updateSM2Schedule,
} from '../engines/spacedRepetitionEngine';

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;

  // Unified Knowledge Store (no built-in formulas; populated via Import Center)
  formulas: FormulaEntry[];
  concepts: ConceptNode[];
  importKnowledgeBundle: (
    newFormulas: FormulaEntry[],
    newConcepts: ConceptNode[],
    overwriteIds: Set<string>
  ) => Promise<void>;
  deleteFormula: (formulaId: string) => Promise<void>;

  // Unified User Learning Store
  progressMap: Map<string, FormulaProgress>;
  schedules: ReviewSchedule[];
  answerRecords: AnswerRecord[];
  notesMap: Map<string, PersonalNote>;
  favoritesSet: Set<string>;

  recordPracticeAnswer: (params: {
    formulaId: string;
    module: AnswerRecord['module'];
    drillType: DrillType;
    abilityTargeted: AnswerRecord['ability_targeted'];
    isCorrect: boolean;
    usedHints: number;
    responseTimeMs?: number;
    selfDifficulty?: 'easy' | 'medium' | 'hard' | 'forgot';
    errorType?: AnswerRecord['error_type'];
    unitErrorDetail?: string;
  }) => Promise<void>;

  saveNote: (formulaId: string, content: string) => Promise<void>;
  toggleFavorite: (formulaId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const LOCAL_STORAGE_KEY = 'formula_lab_local_store_v1';

interface LocalStoreSnapshot {
  formulas: FormulaEntry[];
  concepts: ConceptNode[];
  progress: FormulaProgress[];
  schedules: ReviewSchedule[];
  answerRecords: AnswerRecord[];
  notes: PersonalNote[];
  favorites: FavoriteEntry[];
}

function loadLocalSnapshot(): LocalStoreSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalStoreSnapshot;
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    formulas: [],
    concepts: [],
    progress: [],
    schedules: [],
    answerRecords: [],
    notes: [],
    favorites: [],
  };
}

function saveLocalSnapshot(snap: LocalStoreSnapshot) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // ignore quota errors
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [formulas, setFormulas] = useState<FormulaEntry[]>([]);
  const [concepts, setConcepts] = useState<ConceptNode[]>([]);
  const [progressMap, setProgressMap] = useState<Map<string, FormulaProgress>>(new Map());
  const [schedules, setSchedules] = useState<ReviewSchedule[]>([]);
  const [answerRecords, setAnswerRecords] = useState<AnswerRecord[]>([]);
  const [notesMap, setNotesMap] = useState<Map<string, PersonalNote>>(new Map());
  const [favoritesSet, setFavoritesSet] = useState<Set<string>>(new Set());

  const formatFirestoreError = (operationType: string, path: string, err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    const info = {
      error: msg,
      operationType,
      path,
      authInfo: user ? { uid: user.uid, email: user.email } : null,
    };
    console.error('FirestoreErrorInfo:', JSON.stringify(info));
    return `資料庫同步失敗 (${operationType} @ ${path}): ${msg}`;
  };

  const loadUserFirestoreData = useCallback(async (uid: string) => {
    try {
      const [
        publicFormulasSnap,
        publicConceptsSnap,
        customFormulasSnap,
        customConceptsSnap,
        progressSnap,
        schedulesSnap,
        recordsSnap,
        notesSnap,
        favoritesSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'formulas')),
        getDocs(collection(db, 'concepts')),
        getDocs(collection(db, `users/${uid}/custom_formulas`)),
        getDocs(collection(db, `users/${uid}/custom_concepts`)),
        getDocs(collection(db, `users/${uid}/user_formula_progress`)),
        getDocs(collection(db, `users/${uid}/review_schedule`)),
        getDocs(collection(db, `users/${uid}/answer_records`)),
        getDocs(collection(db, `users/${uid}/personal_notes`)),
        getDocs(collection(db, `users/${uid}/favorites`)),
      ]);

      const mergedFormulas = new Map<string, FormulaEntry>();
      publicFormulasSnap.forEach((d) => mergedFormulas.set(d.id, d.data() as FormulaEntry));
      customFormulasSnap.forEach((d) => mergedFormulas.set(d.id, d.data() as FormulaEntry));

      const mergedConcepts = new Map<string, ConceptNode>();
      publicConceptsSnap.forEach((d) => mergedConcepts.set(d.id, d.data() as ConceptNode));
      customConceptsSnap.forEach((d) => mergedConcepts.set(d.id, d.data() as ConceptNode));

      const pMap = new Map<string, FormulaProgress>();
      progressSnap.forEach((d) => pMap.set(d.id, d.data() as FormulaProgress));

      const schedList: ReviewSchedule[] = [];
      schedulesSnap.forEach((d) => schedList.push(d.data() as ReviewSchedule));

      const recList: AnswerRecord[] = [];
      recordsSnap.forEach((d) => recList.push(d.data() as AnswerRecord));
      recList.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

      const nMap = new Map<string, PersonalNote>();
      notesSnap.forEach((d) => nMap.set(d.id, d.data() as PersonalNote));

      const fSet = new Set<string>();
      favoritesSnap.forEach((d) => fSet.add(d.id));

      setFormulas(Array.from(mergedFormulas.values()));
      setConcepts(Array.from(mergedConcepts.values()));
      setProgressMap(pMap);
      setSchedules(schedList);
      setAnswerRecords(recList);
      setNotesMap(nMap);
      setFavoritesSet(fSet);
    } catch (err) {
      setSyncError(formatFirestoreError('getDocs', `users/${uid}`, err));
    }
  }, []);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      setSyncError(`Google 重新導向登入失敗：${msg}`);
    });

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          await setDoc(
            doc(db, 'users', u.uid),
            {
              uid: u.uid,
              displayName: u.displayName || '學習者',
              photoURL: u.photoURL || '',
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
          await loadUserFirestoreData(u.uid);
        } catch (err) {
          setSyncError(formatFirestoreError('setDoc', `users/${u.uid}`, err));
        }
      } else {
        const local = loadLocalSnapshot();
        setFormulas(local.formulas);
        setConcepts(local.concepts);
        setProgressMap(new Map(local.progress.map((p) => [p.formula_id, p])));
        setSchedules(local.schedules);
        setAnswerRecords(local.answerRecords);
        setNotesMap(new Map(local.notes.map((n) => [n.formula_id, n])));
        setFavoritesSet(new Set(local.favorites.map((f) => f.formula_id)));
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [loadUserFirestoreData]);

  // Persist local snapshot when signed out
  useEffect(() => {
    if (!authLoading && !user) {
      saveLocalSnapshot({
        formulas,
        concepts,
        progress: Array.from(progressMap.values()),
        schedules,
        answerRecords,
        notes: Array.from(notesMap.values()),
        favorites: Array.from(favoritesSet).map((id) => ({
          formula_id: id,
          created_at: new Date().toISOString(),
        })),
      });
    }
  }, [authLoading, user, formulas, concepts, progressMap, schedules, answerRecords, notesMap, favoritesSet]);

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const rMsg = redirectErr instanceof Error ? redirectErr.message : String(redirectErr);
          setSyncError(`Google 登入失敗：${rMsg}`);
          return;
        }
      }
      if (code === 'auth/popup-closed-by-user') {
        setSyncError('您已取消 Google 登入視窗。');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setSyncError('此網域尚未授權 Google 登入，請稍候再試或檢查 Firebase 授權網域。');
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setSyncError(`Google 登入失敗：${msg}`);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const importKnowledgeBundle = useCallback(
    async (
      newFormulas: FormulaEntry[],
      newConcepts: ConceptNode[],
      overwriteIds: Set<string>
    ) => {
      const nextFormulaMap = new Map(formulas.map((f) => [f.formula_id, f]));
      const toSaveFormulas: FormulaEntry[] = [];

      for (const f of newFormulas) {
        if (!nextFormulaMap.has(f.formula_id) || overwriteIds.has(f.formula_id)) {
          nextFormulaMap.set(f.formula_id, f);
          toSaveFormulas.push(f);
        }
      }

      const nextConceptMap = new Map(concepts.map((c) => [c.concept_id, c]));
      for (const c of newConcepts) {
        nextConceptMap.set(c.concept_id, c);
      }

      setFormulas(Array.from(nextFormulaMap.values()));
      setConcepts(Array.from(nextConceptMap.values()));

      if (user) {
        try {
          const batch = writeBatch(db);
          for (const f of toSaveFormulas) {
            batch.set(doc(db, `users/${user.uid}/custom_formulas`, f.formula_id), f);
          }
          for (const c of newConcepts) {
            batch.set(doc(db, `users/${user.uid}/custom_concepts`, c.concept_id), c);
          }
          await batch.commit();
        } catch (err) {
          setSyncError(formatFirestoreError('writeBatch', `users/${user.uid}/custom_formulas`, err));
        }
      }
    },
    [formulas, concepts, user]
  );

  const deleteFormula = useCallback(
    async (formulaId: string) => {
      setFormulas((prev) => prev.filter((f) => f.formula_id !== formulaId));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.uid}/custom_formulas`, formulaId));
        } catch (err) {
          setSyncError(formatFirestoreError('deleteDoc', `users/${user.uid}/custom_formulas/${formulaId}`, err));
        }
      }
    },
    [user]
  );

  const recordPracticeAnswer = useCallback(
    async (params: {
      formulaId: string;
      module: AnswerRecord['module'];
      drillType: DrillType;
      abilityTargeted: AnswerRecord['ability_targeted'];
      isCorrect: boolean;
      usedHints: number;
      responseTimeMs?: number;
      selfDifficulty?: 'easy' | 'medium' | 'hard' | 'forgot';
      errorType?: AnswerRecord['error_type'];
      unitErrorDetail?: string;
    }) => {
      const now = new Date();
      const record: AnswerRecord = {
        record_id: `rec_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
        formula_id: params.formulaId,
        module: params.module,
        drill_type: params.drillType,
        ability_targeted: params.abilityTargeted,
        is_correct: params.isCorrect,
        used_hints: params.usedHints,
        ...(params.responseTimeMs !== undefined ? { response_time_ms: params.responseTimeMs } : {}),
        ...(params.selfDifficulty !== undefined ? { self_difficulty: params.selfDifficulty } : {}),
        ...(params.errorType !== undefined ? { error_type: params.errorType } : {}),
        ...(params.unitErrorDetail !== undefined ? { unit_error_detail: params.unitErrorDetail } : {}),
        timestamp: now.toISOString(),
      };

      const nextProgress = updateFormulaProgressFromAnswer(
        progressMap.get(params.formulaId),
        record
      );

      const quality = computeQualityScore(
        params.isCorrect,
        params.usedHints,
        params.selfDifficulty ?? (params.isCorrect ? 'medium' : 'forgot')
      );
      const scheduleId = `${params.formulaId}__${params.drillType}`;
      const existingSched = schedules.find((s) => s.schedule_id === scheduleId);
      const nextSched = updateSM2Schedule(
        existingSched,
        params.formulaId,
        params.drillType,
        quality,
        now
      );

      setAnswerRecords((prev) => [record, ...prev]);
      setProgressMap((prev) => {
        const copy = new Map(prev);
        copy.set(params.formulaId, nextProgress);
        return copy;
      });
      setSchedules((prev) => {
        const filtered = prev.filter((s) => s.schedule_id !== scheduleId);
        return [...filtered, nextSched];
      });

      if (user) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, `users/${user.uid}/answer_records`, record.record_id), record);
          batch.set(doc(db, `users/${user.uid}/user_formula_progress`, params.formulaId), nextProgress);
          batch.set(doc(db, `users/${user.uid}/review_schedule`, scheduleId), nextSched);
          await batch.commit();
        } catch (err) {
          setSyncError(formatFirestoreError('writeBatch', `users/${user.uid}/answer_records`, err));
        }
      }
    },
    [progressMap, schedules, user]
  );

  const saveNote = useCallback(
    async (formulaId: string, content: string) => {
      const note: PersonalNote = {
        formula_id: formulaId,
        content,
        updated_at: new Date().toISOString(),
      };
      setNotesMap((prev) => {
        const copy = new Map(prev);
        copy.set(formulaId, note);
        return copy;
      });
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.uid}/personal_notes`, formulaId), note);
        } catch (err) {
          setSyncError(formatFirestoreError('setDoc', `users/${user.uid}/personal_notes/${formulaId}`, err));
        }
      }
    },
    [user]
  );

  const toggleFavorite = useCallback(
    async (formulaId: string) => {
      const isFav = favoritesSet.has(formulaId);
      setFavoritesSet((prev) => {
        const copy = new Set(prev);
        if (isFav) copy.delete(formulaId);
        else copy.add(formulaId);
        return copy;
      });
      if (user) {
        try {
          if (isFav) {
            await deleteDoc(doc(db, `users/${user.uid}/favorites`, formulaId));
          } else {
            await setDoc(doc(db, `users/${user.uid}/favorites`, formulaId), {
              formula_id: formulaId,
              created_at: new Date().toISOString(),
            });
          }
        } catch (err) {
          setSyncError(formatFirestoreError('toggleFavorite', `users/${user.uid}/favorites/${formulaId}`, err));
        }
      }
    },
    [favoritesSet, user]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authLoading,
      syncError,
      clearSyncError: () => setSyncError(null),
      signInWithGoogle,
      signOut,
      formulas,
      concepts,
      importKnowledgeBundle,
      deleteFormula,
      progressMap,
      schedules,
      answerRecords,
      notesMap,
      favoritesSet,
      recordPracticeAnswer,
      saveNote,
      toggleFavorite,
    }),
    [
      user,
      authLoading,
      syncError,
      signInWithGoogle,
      signOut,
      formulas,
      concepts,
      importKnowledgeBundle,
      deleteFormula,
      progressMap,
      schedules,
      answerRecords,
      notesMap,
      favoritesSet,
      recordPracticeAnswer,
      saveNote,
      toggleFavorite,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
