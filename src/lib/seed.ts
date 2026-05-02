import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { UserProfile, ChildStats, Stage, Challenge } from "../types";

export async function seedDatabase(userId: string, userEmail: string) {

  // 1. Create Educator
  const educatorId = userId;
  await setDoc(doc(db, "users", educatorId), {
    role: "educator",
    email: userEmail,
    createdAt: serverTimestamp()
  }, { merge: true });

  // 2. Stages
  const stage1: Stage = {
    stageId: "stg1",
    educatorId,
    title: "Basics: Greetings",
    description: "Learn how to say hello and goodbye.",
    orderIndex: 0
  };
  const stage2: Stage = {
    stageId: "stg2",
    educatorId,
    title: "Animals",
    description: "Learn common animals.",
    orderIndex: 1
  };
  await setDoc(doc(db, "stages", stage1.stageId), stage1);
  await setDoc(doc(db, "stages", stage2.stageId), stage2);

  // 3. Challenges
  const c1: Challenge = {
    challengeId: "c1_1",
    stageId: "stg1",
    type: "translation",
    prompt: "How do you say 'Good morning' in Spanish?",
    basePoints: 20
  };
  const c2: Challenge = {
    challengeId: "c1_2",
    stageId: "stg1",
    type: "translation",
    prompt: "How do you say 'Goodbye' in Spanish?",
    basePoints: 20
  };
  const c3: Challenge = {
    challengeId: "c2_1",
    stageId: "stg2",
    type: "translation",
    prompt: "Translate 'The dog is running' to Spanish.",
    basePoints: 30
  };
  await setDoc(doc(db, "challenges", c1.challengeId), c1);
  await setDoc(doc(db, "challenges", c2.challengeId), c2);
  await setDoc(doc(db, "challenges", c3.challengeId), c3);

  // 4. Create a mock child stats (Educator has permission to create to 'children')
  const child1Id = "child_123";

  const childStats: ChildStats = {
    childId: child1Id,
    educatorId,
    name: "Alex (Sample Child)",
    nativeLanguage: "en",
    targetLanguage: "es",
    currentStageId: "stg1",
    points: 0,
    level: 1,
    badges: []
  };
  await setDoc(doc(db, "children", child1Id), childStats);

  console.log("Database seeded successfully");
}
