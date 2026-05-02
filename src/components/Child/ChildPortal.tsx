import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, Navigate, useLocation } from 'react-router-dom';
import { getChild, getChallengesForStage, submitChallengeAnswer, getSubmissionsForChild, updateSubmissionWithAI } from '../../services/dbService';
import { translateAnswer, recommendChallenges } from '../../services/aiService';
import { ChildStats, Challenge, Submission } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { PlayCircle, Star, Shield, ArrowRight, CheckCircle, Loader2, Mic, LucideMic } from 'lucide-react';

export default function ChildPortal({ childId }: { childId: string }) {
  // Using childId directly, assuming auth handles correct routing
  const navigate = useNavigate();
  const location = useLocation();

  const [child, setChild] = useState<ChildStats | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [recommended, setRecommended] = useState<any>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Notifications state
  const [notifications, setNotifications] = useState<{id: number, msg: string, icon: string}[]>([]);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    // Poll for stage advancements or submission updates
    const int = setInterval(async () => {
      if (child) {
        const c = await getChild(childId);
        if (c) {
           let shouldUpdate = false;

           // Check for level up
           if (c.level > child.level) {
              addNotification(`Level Up! You are now level ${c.level} 🌟`, '🌟');
              shouldUpdate = true;
           }
           
           // Check for new badges
           if (c.badges && (!child.badges || c.badges.length > child.badges.length)) {
              addNotification(`New Badge Unlocked! 🛡️`, '🛡️');
              shouldUpdate = true;
           }

           // Check for stage advance
           if (c.currentStageId !== child.currentStageId) {
             const chals = await getChallengesForStage(c.currentStageId);
             setChallenges(chals);
             addNotification(`New Stage Unlocked! New challenges assigned! 🎉`, '🎉');
             shouldUpdate = true;
           }

           // Check for new points
           if (c.points > child.points) {
               addNotification(`+${c.points - child.points} points received!`, '🎁');
               shouldUpdate = true;
           }

           if (shouldUpdate || c.points !== child.points) {
              setChild(c);
           }
        }
        
        const subs = await getSubmissionsForChild(childId);
        
        // Find if any pending submission was approved recently (simplistic check for prototype)
        if (submissions.length > 0) {
           const newlyApproved = subs.find(s => 
              s.status === 'approved' && 
              submissions.find(oldS => oldS.submissionId === s.submissionId && oldS.status !== 'approved')
           );
           if (newlyApproved) {
              addNotification(`Teacher reviewed your answer! You earned ${newlyApproved.awardedPoints} points! 🌟`, '🌟');
           }
        }

        if (subs.length !== submissions.length || subs.some((s, i) => s.status !== submissions[i]?.status)) {
            setSubmissions(subs);
        }
      }
    }, 5000);
    return () => clearInterval(int);
  }, [child, submissions, childId]);

  const addNotification = (msg: string, icon: string) => {
      const id = Date.now();
      setNotifications(prev => [...prev, {id, msg, icon}]);
      setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== id));
      }, 5000);
  }

  const loadInitialData = async () => {
    const c = await getChild(childId);
    if (!c) return;
    setChild(c);
    
    const subs = await getSubmissionsForChild(childId);
    setSubmissions(subs);
    
    const chals = await getChallengesForStage(c.currentStageId);
    setChallenges(chals);
    
    try {
      const rec = await recommendChallenges(c.currentStageId, subs, chals);
      setRecommended(rec);
    } catch(e) { console.error("AI recommend error", e); }
  };

  if (!child) return <div className="p-12 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-500" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 w-full relative">
      {/* Toast Notifications container */}
      <div className="fixed top-4 right-4 z-50 space-y-2 pointer-events-none">
        <AnimatePresence>
           {notifications.map(n => (
              <motion.div 
                 key={n.id}
                 initial={{ opacity: 0, scale: 0.9, x: 20 }}
                 animate={{ opacity: 1, scale: 1, x: 0 }}
                 exit={{ opacity: 0, scale: 0.9, y: -20 }}
                 className="bg-indigo-600 text-white p-4 rounded-xl shadow-2xl flex items-center gap-3 font-bold pointer-events-auto"
              >
                  <span className="text-2xl">{n.icon}</span>
                  {n.msg}
              </motion.div>
           ))}
        </AnimatePresence>
      </div>

      <StatsHeader child={child} />

      <Routes>
        <Route path="dashboard" element={
          <div className="space-y-8">
            <RecommendedChallenge recommended={recommended} challenges={challenges} onPlay={(c) => navigate(`/child/challenge/${c.challengeId}`)} />
            <ChallengeList challenges={challenges} submissions={submissions} onSelect={(c) => navigate(`/child/challenge/${c.challengeId}`)} stageId={child.currentStageId} />
          </div>
        } />
        <Route path="challenge/:challengeId" element={
          <ChallengeRouteWrapper 
            child={child} 
            challenges={challenges} 
            submissions={submissions}
            onClose={() => navigate('/child/dashboard')}
            onComplete={async (chal, ans) => {
              navigate('/child/dashboard');
              const subId = await submitChallengeAnswer(child.childId, chal, ans);
              if (subId) {
                getSubmissionsForChild(child.childId).then(setSubmissions);
                try {
                  const aiData = await translateAnswer(ans, child.targetLanguage, child.nativeLanguage, chal.prompt, chal.basePoints);
                  await updateSubmissionWithAI(child.childId, subId, {
                     translatedAnswer: aiData.translatedAnswer,
                     simplifiedTranslation: aiData.simplifiedTranslation,
                     languageHint: aiData.languageHint,
                     aiSuggestedPoints: aiData.aiSuggestedPoints,
                     aiFeedback: aiData.aiFeedback,
                     aiReasoning: aiData.aiReasoning
                  });
                  getSubmissionsForChild(child.childId).then(setSubmissions);
                } catch(e) { console.error("AI error", e); }
              }
            }}
          />
        } />
        <Route path="*" element={<Navigate to="dashboard" />} />
      </Routes>
    </div>
  );
}

function ChallengeRouteWrapper({ child, challenges, submissions, onClose, onComplete }: any) {
  const pathParts = useLocation().pathname.split('/');
  const challengeId = pathParts[pathParts.length - 1];
  const challenge = challenges.find((c: Challenge) => c.challengeId === challengeId);
  const submission = submissions.find((s: Submission) => s.challengeId === challengeId);

  if (!challenge) return <div className="text-center p-8">Loading challenge...</div>;

  return <ChallengeInterface challenge={challenge} child={child} submission={submission} onClose={onClose} onComplete={(ans: string) => onComplete(challenge, ans)} />
}

function StatsHeader({ child }: { child: ChildStats }) {
  // calculate progress towards next level
  // Let's assume 1 level = 100 points
  const pointsTowardsNextLevel = child.points % 100;
  const progressPercentage = Math.min((pointsTowardsNextLevel / 100) * 100, 100);

  const dailyMessages = [
    "Today's goal: Make a small improvement! 🌱",
    "Don't worry about mistakes, they help you learn! ✨",
    "Practicing a little bit every day is the secret! 🚀",
    "Your effort is what matters most! ❤️"
  ];
  // Simple deterministic pick based on date
  const todaysMsg = dailyMessages[new Date().getDate() % dailyMessages.length];

  return (
    <div className="space-y-6">
      {/* Daily Psychological Message */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-center justify-center text-indigo-700 font-bold font-mono text-sm uppercase tracking-wide">
        {todaysMsg}
      </div>

      <div className="flex flex-col justify-between items-stretch bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col md:flex-row justify-between items-center mb-6">
          <div className="flex items-center gap-4">
             <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center text-3xl">👦</div>
             <div>
               <h2 className="text-xl font-bold text-slate-800">Hi, {child.name.split(' ')[0]}!</h2>
               <p className="text-sm text-slate-500 font-medium font-mono uppercase tracking-widest text-indigo-600">Stage: {child.currentStageId}</p>
             </div>
          </div>
          <div className="flex items-center gap-6 mt-4 md:mt-0">
            <div className="text-center">
               <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Growth</div>
               <div className="text-2xl font-black text-amber-500 font-mono flex items-center justify-center gap-1">
                 <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
               </div>
            </div>
            <div className="text-center">
               <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Level</div>
               <div className="text-2xl font-black text-indigo-500 font-mono">{child.level}</div>
            </div>
            <div className="text-center">
               <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Badges</div>
               <div className="text-2xl font-black text-emerald-500 font-mono flex items-center justify-center gap-1">
                 {child.badges?.length || 0}
                 <Shield className="w-5 h-5 text-emerald-500 fill-emerald-500" />
               </div>
            </div>
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full">
           <div className="flex justify-between items-center mb-1">
             <span className="text-xs font-bold text-slate-500">Level {child.level}</span>
             <span className="text-xs font-bold text-slate-500">Level {child.level + 1}</span>
           </div>
           <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden border border-slate-200 relative">
              <motion.div 
                initial={{ width: 0 }} 
                animate={{ width: `${progressPercentage}%` }} 
                transition={{ duration: 1, ease: 'easeOut' }}
                className="bg-gradient-to-r from-amber-400 to-orange-500 h-full rounded-full" 
              />
           </div>
           <div className="text-center text-[10px] text-slate-400 font-mono mt-1 font-bold">
             Keep going! You're making progress toward the next level!
           </div>
        </div>
      </div>
    </div>
  );
}

function RecommendedChallenge({ recommended, challenges, onPlay }: { recommended: any, challenges: Challenge[], onPlay: (c: Challenge) => void }) {
  if (!recommended || !recommended.recommendedChallengeId) return null;
  
  const handlePlay = () => {
    const c = challenges.find(ch => ch.challengeId === recommended.recommendedChallengeId);
    if(c) onPlay(c);
  };

  return (
    <motion.div initial={{scale:0.95, opacity:0}} animate={{scale:1, opacity:1}} className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg overflow-hidden relative">
      <div className="absolute -right-10 -top-10 opacity-20"><Star className="w-48 h-48" /></div>
      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider">AI Recommended</span>
          </div>
          <h3 className="text-xl font-bold mb-1">Next up for you!</h3>
          <p className="text-indigo-100 text-sm">{recommended.reasoning || "Based on your progress, this is a great next step."}</p>
        </div>
        <button 
          onClick={handlePlay}
          className="bg-white text-indigo-600 font-bold px-6 py-3 rounded-xl hover:bg-slate-50 transition-colors flex-shrink-0 flex items-center gap-2 cursor-pointer"
        >
          <PlayCircle className="w-5 h-5"/> Play Now
        </button>
      </div>
    </motion.div>
  );
}

function ChallengeList({ challenges, submissions, onSelect, stageId }: { challenges: Challenge[], submissions: Submission[], onSelect: (c: Challenge) => void, stageId: string }) {
  return (
    <div>
       <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><Shield className="w-5 h-5 text-indigo-500"/> Challenges in {stageId}</h3>
       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {challenges.map(ch => {
            const sub = submissions.find(s => s.challengeId === ch.challengeId);
            let statusColor = "bg-white border-slate-200 hover:border-indigo-300";
            let statusText = "";
            let interactive = true;
            
            if (sub?.status === 'approved') { 
              statusColor = "bg-emerald-50 border-emerald-200 hover:border-emerald-300"; 
              statusText = "See Feedback 🌟"; 
              interactive = true; 
            } else if (sub?.status === 'pending_educator' || sub?.status === 'pending_ai') { 
              statusColor = "bg-amber-50 border-amber-200 hover:border-amber-300"; 
              statusText = "In Review ⏳"; 
              interactive = true; 
            }

            return (
              <div 
                key={ch.challengeId} 
                className={`p-5 rounded-xl border shadow-sm transition ${statusColor} ${interactive ? 'hover:shadow-md cursor-pointer' : 'opacity-90'}`} 
                onClick={() => interactive && onSelect(ch)}
              >
                <div className="text-[10px] text-slate-400 uppercase font-bold mb-2">{ch.type}</div>
                <div className="font-medium text-slate-800 mb-6">{ch.prompt}</div>
                <div className="flex justify-between items-center mt-auto">
                  <div className="bg-amber-100 text-amber-700 px-2 py-1 rounded text-xs font-bold font-mono">+{ch.basePoints} pts</div>
                  {statusText ? (
                    <span className="text-xs font-bold font-mono opacity-80">{statusText}</span>
                  ) : (
                    <PlayCircle className="w-5 h-5 text-indigo-400" />
                  )}
                </div>
              </div>
            )
          })}
          {challenges.length === 0 && (
            <div className="col-span-full py-8 text-center text-slate-400">No challenges available for this stage yet.</div>
          )}
       </div>
    </div>
  );
}

function ChallengeInterface({ challenge, child, submission, onClose, onComplete }: any) {
  const [ans, setAns] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const submit = () => {
    if(ans.trim()) onComplete(ans);
  };

  const toggleRecording = () => {
    if (!isRecording) {
      setIsRecording(true);
      // Simulate speech recognition timeout
      setTimeout(() => {
        setAns(prev => prev + (prev ? " " : "") + "Había una vez un perro pequeño.");
        setIsRecording(false);
      }, 3000);
    } else {
      setIsRecording(false);
    }
  };

  const showReview = submission && !isRetrying;

  return (
    <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} className="max-w-2xl mx-auto bg-white border border-slate-200 shadow-xl rounded-2xl overflow-hidden mt-8">
      <div className="bg-indigo-600 p-6 text-white flex justify-between items-center">
        <div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-indigo-200 mb-1">{challenge.type} Challenge</div>
          <h2 className="text-xl font-bold">{challenge.prompt}</h2>
        </div>
        <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center font-bold text-lg" title="Growth Points Available">
          {challenge.basePoints}
        </div>
      </div>
      <div className="p-6 md:p-8 relative">
        {showReview ? (
          <div className="space-y-6">
             <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
               <div className="text-xs font-bold text-slate-500 uppercase mb-2">You wrote:</div>
               <div className="text-lg text-slate-800">{submission.nativeAnswer}</div>
             </div>
             
             {submission.status === 'pending_educator' || submission.status === 'pending_ai' ? (
                <div className="bg-amber-50 border border-amber-200 p-6 rounded-xl text-amber-800 text-center font-bold">
                  Your teacher is reviewing your answer to help you grow! 🌱
                </div>
             ) : (
                <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-xl relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-4 opacity-10"><Star size={64}/></div>
                   <div className="text-xs font-bold text-emerald-600 uppercase mb-2">Teacher & AI Feedback</div>
                   <div className="text-lg text-emerald-900 font-medium mb-4 relative z-10">
                     {submission.educatorFeedback || submission.aiFeedback || "You are making great progress!"}
                   </div>
                   {submission.languageHint && (
                      <div className="mb-4 p-3 bg-white/60 border border-emerald-100 rounded-lg relative z-10">
                        <div className="text-[10px] font-bold text-emerald-500 uppercase mb-1">💡 Language Hint</div>
                        <div className="text-sm font-medium text-emerald-800">{submission.languageHint}</div>
                      </div>
                   )}
                   {submission.awardedPoints != null && (
                     <div className="inline-flex items-center gap-2 bg-white rounded-lg px-3 py-1 text-emerald-700 font-bold border border-emerald-100 shadow-sm relative z-10">
                       <Star className="w-4 h-4 fill-emerald-500 text-emerald-500"/>
                       +{submission.awardedPoints} points awarded
                     </div>
                   )}
                </div>
             )}
             
             <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-slate-100">
                <button onClick={onClose} className="px-6 py-3 rounded-xl text-slate-500 hover:bg-slate-100 font-bold transition-colors cursor-pointer">Back to Dashboard</button>
                <button 
                  onClick={() => setIsRetrying(true)}
                  className="bg-white border-2 border-indigo-200 text-indigo-600 hover:bg-indigo-50 font-bold py-3 px-6 rounded-xl transition-colors cursor-pointer"
                >
                  Try Again for More Practice 💪
                </button>
             </div>
          </div>
        ) : (
          <>
            <label className="block text-sm font-bold text-slate-700 mb-2">Your Answer ({child.nativeLanguage})</label>
            
            <div className="relative">
              <textarea 
                autoFocus
                value={ans}
                onChange={e => setAns(e.target.value)}
                className="w-full border-2 border-slate-200 rounded-xl p-4 pr-16 min-h-[140px] focus:outline-none focus:border-indigo-500 text-lg transition-colors resize-none"
                placeholder="Type or speak your answer here..."
              />
              <button
                onClick={toggleRecording}
                className={`absolute right-4 bottom-4 w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-sm ${
                  isRecording 
                    ? 'bg-rose-500 text-white animate-pulse shadow-rose-500/50' 
                    : 'bg-white border border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50'
                }`}
                title="Voice to text (Simulated)"
              >
                <Mic size={18} />
              </button>
            </div>

            {isRecording && <p className="text-xs text-rose-500 font-bold mt-2 animate-pulse flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Listening...</p>}

            <div className="flex justify-end gap-3 mt-6">
               <button onClick={() => isRetrying ? setIsRetrying(false) : onClose()} className="px-6 py-3 rounded-xl text-slate-500 hover:bg-slate-100 font-bold transition-colors cursor-pointer">Cancel</button>
               <button 
                 onClick={submit} 
                 disabled={!ans.trim() || isRecording}
                 className="bg-indigo-600 disabled:bg-slate-300 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:cursor-not-allowed text-lg cursor-pointer shadow-indigo-600/20 shadow-lg"
               >
                 Submit answer <ArrowRight className="w-5 h-5"/>
               </button>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
