import { collection, doc, setDoc, getDoc, getDocs, updateDoc, query, where, orderBy, serverTimestamp, runTransaction } from "firebase/firestore";
import { db, auth } from "../lib/firebase";
import { ChildStats, Stage, Challenge, Submission } from "../types";

export enum OperationType {
  CREATE = 'create', UPDATE = 'update', DELETE = 'delete', LIST = 'list', GET = 'get', WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getChild(childId: string) {
  try {
    const d = await getDoc(doc(db, "children", childId));
    return d.exists() ? { childId: d.id, ...d.data() } as ChildStats : null;
  } catch (e) {
    handleFirestoreError(e, OperationType.GET, `children/${childId}`);
  }
}

export async function getChildrenForEducator(educatorId: string) {
  try {
    const q = query(collection(db, "children"), where("educatorId", "==", educatorId));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ childId: d.id, ...d.data() } as ChildStats));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, `children`);
    return [];
  }
}

export async function addChild(educatorId: string, data: Omit<ChildStats, 'childId' | 'educatorId' | 'points' | 'level' | 'badges' | 'currentStageId'>, firstStageId: string) {
  try {
    const newChildRef = doc(collection(db, "children"));
    await setDoc(newChildRef, {
      ...data,
      educatorId,
      currentStageId: firstStageId,
      points: 0,
      level: 1,
      badges: []
    });
    
    // Also create dummy user login doc
    const userRef = doc(db, "users", newChildRef.id);
    await setDoc(userRef, {
      role: "child",
      email: `${newChildRef.id}@temp.eduquest.com`,
      createdAt: serverTimestamp()
    });

    return newChildRef.id;
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, `children`);
  }
}

export async function updateChild(childId: string, data: Partial<ChildStats>) {
  try {
    await updateDoc(doc(db, `children/${childId}`), data);
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, `children/${childId}`);
  }
}

export async function addAuditLog(actorId: string, action: string, targetId: string) {
  try {
    const logRef = doc(collection(db, "auditLogs"));
    await setDoc(logRef, {
      actorId,
      actorRole: "educator",
      action,
      targetId,
      timestamp: serverTimestamp()
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, `auditLogs`);
  }
}

export async function getAuditLogs(actorId: string) {
  try {
    const q = query(collection(db, "auditLogs"), where("actorId", "==", actorId), orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ logId: d.id, ...d.data() }));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, `auditLogs`);
    return [];
  }
}

export async function getStages() {
  try {
    const q = query(collection(db, "stages"), orderBy("orderIndex", "asc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ stageId: d.id, ...d.data() } as Stage));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, `stages`);
    return [];
  }
}

export async function getChallengesForStage(stageId: string) {
  try {
    const q = query(collection(db, "challenges"), where("stageId", "==", stageId));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ challengeId: d.id, ...d.data() } as Challenge));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, `challenges`);
    return [];
  }
}

export async function getSubmissionsForChild(childId: string) {
  try {
    const q = collection(db, `children/${childId}/submissions`);
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ submissionId: d.id, ...d.data() } as Submission));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, `children/${childId}/submissions`);
    return [];
  }
}

export async function submitChallengeAnswer(childId: string, challenge: Challenge, nativeAnswer: string) {
  try {
    const newSubRef = doc(collection(db, `children/${childId}/submissions`));
    await setDoc(newSubRef, {
      challengeId: challenge.challengeId,
      stageId: challenge.stageId,
      status: "pending_ai",
      nativeAnswer
    });
    return newSubRef.id;
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, `children/${childId}/submissions`);
  }
}

export async function updateSubmissionWithAI(childId: string, submissionId: string, aiData: any) {
  try {
    await updateDoc(doc(db, `children/${childId}/submissions/${submissionId}`), {
      status: "pending_educator",
      translatedAnswer: aiData.translatedAnswer || "",
      aiSuggestedPoints: aiData.aiSuggestedPoints || 0,
      aiFeedback: aiData.aiFeedback || ""
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, `children/${childId}/submissions/${submissionId}`);
  }
}

// Educator approves and changes status
export async function approveSubmission(childId: string, submissionId: string, awardedPoints: number, educatorFeedback: string) {
  try {
    await runTransaction(db, async (transaction) => {
      const subRef = doc(db, `children/${childId}/submissions/${submissionId}`);
      const childRef = doc(db, `children/${childId}`);

      const subDoc = await transaction.get(subRef);
      if (!subDoc.exists()) throw new Error("Submission not found");

      const childDoc = await transaction.get(childRef);
      if (!childDoc.exists()) throw new Error("Child not found");

      transaction.update(subRef, {
        status: "approved",
        awardedPoints,
        educatorFeedback
      });

      transaction.update(childRef, {
        points: (childDoc.data().points || 0) + awardedPoints,
      });
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, `children/${childId}/submissions transaction`);
  }
}

// Logic for advancing a stage
export async function tryAdvanceStage(childId: string, currentStageId: string) {
  try {
    const stages = await getStages();
    const currIdx = stages.findIndex(s => s.stageId === currentStageId);
    if (currIdx >= 0 && currIdx < stages.length - 1) {
      const nextStage = stages[currIdx + 1];
      await updateDoc(doc(db, `children/${childId}`), {
        currentStageId: nextStage.stageId
      });
      return nextStage;
    }
    return null;
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, `children/${childId}`);
  }
}
