import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { getChildrenForEducator, addChild, updateChild, getAuditLogs, getStages, getChallengesForStage, getChild, getSubmissionsForChild, approveSubmission, tryAdvanceStage, addAuditLog } from '../../services/dbService';
import { ChildStats, Stage, Challenge, Submission } from '../../types';
import { Users, BookOpen, Activity, Plus, FileEdit, Trash2, Mail, CheckCircle, ArrowRight, X, UserX, Loader2, BarChart3, TrendingUp, Trophy, FileText, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function EducatorPortal({ educatorId }: { educatorId: string }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [notifications, setNotifications] = useState<{id: number, msg: string, icon: string}[]>([]);
  const [children, setChildren] = useState<ChildStats[]>([]);
  const [totalSubmissions, setTotalSubmissions] = useState<number>(0);

  useEffect(() => {
    getChildrenForEducator(educatorId).then(setChildren);
  }, [educatorId]);

  useEffect(() => {
    // Simulate real-time notifications for educator
    const int = setInterval(async () => {
      if (children.length > 0) {
        let currentTotalSubs = 0;
        let hasPendingAiIssue = false;

        for (const child of children) {
          const subs = await getSubmissionsForChild(child.childId);
          currentTotalSubs += subs.length;
          
          // Check if AI flagged any issue recently (e.g. low points suggested but pending_educator)
          const flagged = subs.find(s => s.status === 'pending_educator' && (s.aiSuggestedPoints || 0) < 3);
          if (flagged) hasPendingAiIssue = true;
        }

        if (totalSubmissions !== 0 && currentTotalSubs > totalSubmissions) {
          addNotification("New challenge submitted by a student!", "📝");
        }
        
        if (hasPendingAiIssue && Math.random() > 0.8) {
           // Randomize to not spam, just simulate the feature occasionally if condition met
           addNotification("AI flagged an issue with a recent submission.", "⚠️");
        }

        setTotalSubmissions(currentTotalSubs);
      }
    }, 5000);
    return () => clearInterval(int);
  }, [children, totalSubmissions, educatorId]);

  const addNotification = (msg: string, icon: string) => {
      const id = Date.now();
      setNotifications(prev => [...prev, {id, msg, icon}]);
      setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 6000);
  }

  return (
    <div className="flex h-[calc(100vh-65px)] overflow-hidden bg-slate-50 w-full relative">
      {/* Toast Notifications */}
      <div className="absolute top-4 right-8 z-50 space-y-2 pointer-events-none">
        <AnimatePresence>
           {notifications.map(n => (
              <motion.div 
                 key={n.id}
                 initial={{ opacity: 0, scale: 0.9, x: 20 }}
                 animate={{ opacity: 1, scale: 1, x: 0 }}
                 exit={{ opacity: 0, scale: 0.9, y: -20 }}
                 className="bg-indigo-900 text-white p-4 rounded-xl shadow-2xl flex items-center gap-3 font-bold pointer-events-auto border border-indigo-700"
              >
                  <span className="text-2xl">{n.icon}</span>
                  {n.msg}
              </motion.div>
           ))}
        </AnimatePresence>
      </div>

      {/* Sidebar */}
      <div className="w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
        <div className="p-6">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6 border-b border-slate-800 pb-2">Educator Portal</div>
          <nav className="space-y-2">
            <SidebarItem icon={<Users size={18}/>} label="Children Dashboard" active={location.pathname.startsWith('/educator/dashboard')} onClick={() => navigate('/educator/dashboard')} />
            <SidebarItem icon={<BookOpen size={18}/>} label="Stages & Challenges" active={location.pathname.startsWith('/educator/stages')} onClick={() => navigate('/educator/stages')} />
            <SidebarItem icon={<BarChart3 size={18}/>} label="Reports" active={location.pathname.startsWith('/educator/reports')} onClick={() => navigate('/educator/reports')} />
            <SidebarItem icon={<Shield size={18}/>} label="Team Roles" active={location.pathname.startsWith('/educator/team')} onClick={() => navigate('/educator/team')} />
            <SidebarItem icon={<Activity size={18}/>} label="Audit Logs" active={location.pathname.startsWith('/educator/audit')} onClick={() => navigate('/educator/audit')} />
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto bg-slate-50 p-6 md:p-10 relative">
        <Routes>
          <Route path="dashboard" element={<ChildrenDashboard educatorId={educatorId} onSelectChild={(id) => navigate(`/educator/dashboard/child/${id}`)} />} />
          <Route path="dashboard/child/:childId" element={<ChildDetailRouteWrapper educatorId={educatorId} />} />
          <Route path="stages" element={<StagesManager educatorId={educatorId} />} />
          <Route path="reports" element={<ReportsDashboard educatorId={educatorId} />} />
          <Route path="team" element={<TeamRolesManager educatorId={educatorId} />} />
          <Route path="audit" element={<AuditLogViewer educatorId={educatorId} />} />
          <Route path="*" element={<Navigate to="dashboard" />} />
        </Routes>
      </div>
    </div>
  );
}

function ChildDetailRouteWrapper({ educatorId }: { educatorId: string }) {
  const navigate = useNavigate();
  // Using useLocation or useParams to extract ID. 
  // Custom hook for useParams to avoid needing the exact type.
  const pathParts = useLocation().pathname.split('/');
  const childId = pathParts[pathParts.length - 1];
  
  return <ChildDetail educatorId={educatorId} childId={childId} onBack={() => navigate('/educator/dashboard')} />
}

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${active ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 text-slate-400 hover:text-white'}`}
    >
      {icon} {label}
    </button>
  );
}

// ----------------------------------------------------------------------
// DASHBOARD (CHILDREN)
// ----------------------------------------------------------------------

function ChildrenDashboard({ educatorId, onSelectChild }: { educatorId: string, onSelectChild: (id: string) => void }) {
  const [children, setChildren] = useState<ChildStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildStats | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);

  useEffect(() => {
    loadData();
  }, [educatorId]);

  const loadData = async () => {
    setLoading(true);
    const [c, s] = await Promise.all([getChildrenForEducator(educatorId), getStages()]);
    setChildren(c);
    setStages(s);
    setLoading(false);
  };

  const handleCreateChild = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = fd.get('name') as string;
    const nativeLanguage = fd.get('nativeLanguage') as string;
    const targetLanguage = fd.get('targetLanguage') as string;
    if (name && stages.length > 0) {
      const childId = await addChild(educatorId, { name, nativeLanguage, targetLanguage }, stages[0].stageId);
      if (childId) {
        await addAuditLog(educatorId, `Added child ${name}`, childId);
        setIsAdding(false);
        loadData();
      }
    }
  };

  const handleEditChild = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingChild) return;
    const fd = new FormData(e.currentTarget);
    const name = fd.get('name') as string;
    const nativeLanguage = fd.get('nativeLanguage') as string;
    const targetLanguage = fd.get('targetLanguage') as string;
    
    await updateChild(editingChild.childId, { name, nativeLanguage, targetLanguage });
    await addAuditLog(educatorId, `Edited child ${name}`, editingChild.childId);
    setEditingChild(null);
    loadData();
  };

  const handleDelete = async (childId: string, name: string) => {
     if(confirm(`Are you sure you want to delete ${name}?`)) {
        await deleteDoc(doc(db, "children", childId));
        await deleteDoc(doc(db, "users", childId)); // cleanup mock user
        await addAuditLog(educatorId, `Deleted child ${name}`, childId);
        loadData();
     }
  }

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Children</h2>
          <p className="text-slate-500">Manage your students and their progress.</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2">
          <Plus size={16} /> Add Child
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>
      ) : children.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-sm">
          <UserX className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-2">No children found</h3>
          <p className="text-slate-500 max-w-sm mx-auto mb-6">You haven't added any students yet. Add a child to start tracking their progress.</p>
          <button onClick={() => setIsAdding(true)} className="bg-white border-2 border-indigo-100 text-indigo-600 px-6 py-2 rounded-lg font-bold hover:bg-indigo-50 transition-colors">Start adding now</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {children.map(child => (
            <div key={child.childId} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative group">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center font-bold text-xl uppercase">
                  {child.name.charAt(0)}
                </div>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={(e) => { e.stopPropagation(); setEditingChild(child); }} className="text-slate-400 hover:text-indigo-500">
                    <FileEdit size={16} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(child.childId, child.name); }} className="text-slate-400 hover:text-rose-500">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <h3 className="font-bold text-lg text-slate-900 mb-1">{child.name}</h3>
              <p className="text-xs text-slate-500 mb-4">{child.nativeLanguage.toUpperCase()} → {child.targetLanguage.toUpperCase()}</p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Stage</div>
                  <div className="text-slate-800 font-mono text-sm font-bold truncate" title={child.currentStageId}>{child.currentStageId}</div>
                </div>
                 <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Points</div>
                  <div className="text-slate-800 font-mono text-sm font-bold truncate">{child.points}</div>
                </div>
              </div>

              <button onClick={() => onSelectChild(child.childId)} className="w-full py-2 bg-slate-900 hover:bg-indigo-600 transition-colors text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                Manage Progress <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {(isAdding || editingChild) && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div initial={{scale:0.95, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-lg">{editingChild ? 'Edit Child' : 'Add New Child'}</h3>
              <button onClick={() => { setIsAdding(false); setEditingChild(null); }} className="text-slate-400 hover:text-slate-600"><X size={20}/></button>
            </div>
            <form onSubmit={editingChild ? handleEditChild : handleCreateChild} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Full Name</label>
                <input required name="name" defaultValue={editingChild?.name} className="w-full border-2 border-slate-200 rounded-lg px-4 py-2 focus:border-indigo-500 focus:outline-none" placeholder="e.g. Mateo Garcia" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Native Lang</label>
                  <select name="nativeLanguage" defaultValue={editingChild?.nativeLanguage || "es"} className="w-full border-2 border-slate-200 rounded-lg px-4 py-2 focus:border-indigo-500 focus:outline-none">
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Target Lang</label>
                  <select name="targetLanguage" defaultValue={editingChild?.targetLanguage || "en"} className="w-full border-2 border-slate-200 rounded-lg px-4 py-2 focus:border-indigo-500 focus:outline-none">
                    <option value="es">Spanish</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>
               {!editingChild && stages.length === 0 && <p className="text-rose-500 text-xs mt-2 font-medium">Warning: No stages exist. Please create a stage first.</p>}
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setIsAdding(false); setEditingChild(null); }} className="px-4 py-2 font-medium text-slate-500 hover:text-slate-800">Cancel</button>
                <button type="submit" disabled={!editingChild && stages.length === 0} className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50">{editingChild ? 'Save Changes' : 'Add Student'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// CHILD DETAIL & REVIEW
// ----------------------------------------------------------------------

function ChildDetail({ educatorId, childId, onBack }: { educatorId: string, childId: string, onBack: () => void }) {
  const [child, setChild] = useState<ChildStats | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  useEffect(() => {
    loadChild();
  }, [childId]);

  const loadChild = async () => {
    const [c, s] = await Promise.all([getChild(childId), getSubmissionsForChild(childId)]);
    setChild(c);
    setSubmissions(s);
  };

  const handleInvite = async () => {
     // Mocking an email invite
     alert(`Invite email to be sent to ${childId}@temp.eduquest.com with login instructions.`);
     await addAuditLog(educatorId, `Sent invite to ${child?.name}`, childId);
  }

  const handleApprove = async (sub: Submission, awardedPoints: number, educatorFeedback: string) => {
    if (!child) return;
    try {
      await approveSubmission(childId, sub.submissionId, awardedPoints, educatorFeedback);
      await addAuditLog(educatorId, `Approved submission ${sub.submissionId} with ${awardedPoints} pts`, childId);
      
      const [newChild, newSubs] = await Promise.all([getChild(childId), getSubmissionsForChild(childId)]);
      if (newChild && newSubs) {
        setChild(newChild);
        setSubmissions(newSubs);

        const approvedCount = newSubs.filter(s => s.status === 'approved' && s.stageId === newChild.currentStageId).length;
        if (approvedCount >= 2) { // mockup threshold
           const advanced = await tryAdvanceStage(childId, newChild.currentStageId);
           if (advanced) {
             await addAuditLog(educatorId, `Passed stage ${newChild.currentStageId} -> ${advanced.stageId}`, childId);
             getChild(childId).then(setChild);
           }
        }
      }
    } catch(e) { console.error(e); }
  };

  if (!child) return <div className="p-12 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-500" /></div>;

  const pendingSubs = submissions.filter(s => s.status === "pending_educator" || s.status === "pending_ai"); // educator can override ai

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
      <button onClick={onBack} className="text-slate-400 hover:text-indigo-600 flex items-center gap-2 text-sm font-bold uppercase tracking-widest transition-colors mb-2">
        <ArrowRight size={14} className="rotate-180" /> Back to Dashboard
      </button>

      <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
         <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl flex items-center justify-center font-black text-2xl shadow-inner">
               {child.name.charAt(0)}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-1">{child.name}</h2>
              <div className="flex gap-4 text-sm font-medium text-slate-500">
                 <span className="bg-slate-100 px-2 flex items-center rounded">{child.targetLanguage.toUpperCase()} Learner</span>
                 <span>Stage: <span className="font-mono text-indigo-600 font-bold">{child.currentStageId}</span></span>
              </div>
            </div>
         </div>
         <div className="flex gap-3 w-full md:w-auto">
            <button onClick={handleInvite} className="flex-1 md:flex-none border-2 border-indigo-100 text-indigo-600 hover:bg-indigo-50 px-4 py-2 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors">
              <Mail size={16} /> Send Invite
            </button>
         </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-6 relative overflow-hidden shadow-sm">
             <div className="absolute top-0 right-0 p-4 opacity-10"><Activity size={64}/></div>
             <h3 className="font-bold text-lg text-indigo-900 mb-4 relative z-10 flex items-center gap-2">
               <Activity className="text-indigo-600" size={20}/> Behavior & Learning Insights
             </h3>
             <div className="space-y-4 relative z-10 text-sm text-indigo-800">
               <p><span className="font-bold block text-xs uppercase text-indigo-500 mb-1">Pattern Analysis</span> 
               Matches show they struggle slightly with verb conjugations but excel at vocabulary. They respond better to visual challenges.</p>
               
               <p><span className="font-bold block text-xs uppercase text-indigo-500 mb-1">Suggested Focus</span> 
               Assign more challenges involving daily routines to practice action verbs naturally.</p>
             </div>
          </div>
          
          <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-6 relative overflow-hidden shadow-sm">
             <div className="absolute top-0 right-0 p-4 opacity-10"><TrendingUp size={64}/></div>
             <h3 className="font-bold text-lg text-emerald-900 mb-4 relative z-10 flex items-center gap-2">
               <Trophy className="text-emerald-500" size={20}/> Alternative Challenges
             </h3>
             <div className="space-y-3 relative z-10 text-sm">
               <div className="bg-white border border-emerald-100 p-3 rounded-lg flex justify-between items-center">
                 <div>
                   <div className="font-bold text-emerald-800">Describe your morning</div>
                   <div className="text-xs text-emerald-600">Audio/Speech Practice</div>
                 </div>
                 <button className="text-xs font-bold bg-emerald-100 text-emerald-700 px-3 py-1 rounded hover:bg-emerald-200 transition">Assign</button>
               </div>
               <div className="bg-white border border-emerald-100 p-3 rounded-lg flex justify-between items-center">
                 <div>
                   <div className="font-bold text-emerald-800">Label classroom items</div>
                   <div className="text-xs text-emerald-600">Vocabulary Expansion</div>
                 </div>
                 <button className="text-xs font-bold bg-emerald-100 text-emerald-700 px-3 py-1 rounded hover:bg-emerald-200 transition">Assign</button>
               </div>
             </div>
          </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
         <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 flex justify-between items-center text-white">
              <h3 className="font-bold flex items-center gap-2"><CheckCircle size={18} className="text-emerald-400"/> Pending Reviews</h3>
              <span className="bg-indigo-500/30 text-indigo-200 px-2 py-0.5 rounded text-xs font-bold font-mono">{pendingSubs.length}</span>
            </div>
            
            <div className="p-6">
              {pendingSubs.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100"><CheckCircle className="text-slate-300 w-8 h-8" /></div>
                  <p className="text-slate-500">No submissions pending review.</p>
                </div>
              ) : (
                <div className="space-y-6">
                   {pendingSubs.map(sub => (
                     <PendingSubmissionCard key={sub.submissionId} sub={sub} onApprove={handleApprove} />
                   ))}
                </div>
              )}
            </div>
         </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------
// PENDING SUBMISSION CARD (EDUCATOR CONTROL LAYER)
// ----------------------------------------------------------------------
const PendingSubmissionCard: React.FC<{ sub: Submission, onApprove: (sub: Submission, finalPts: number, feedback: string) => void }> = ({ sub, onApprove }) => {
  const [isManual, setIsManual] = useState(false);
  const aiPts = sub.aiSuggestedPoints || 0;
  const [finalPoints, setFinalPoints] = useState(aiPts);
  const [feedback, setFeedback] = useState(sub.aiFeedback || "");

  // Simulated current user role for demonstration
  const currentUserRole: string = 'main_educator'; // Try changing to 'assistant_educator' or 'read_only'

  const handleToggle = () => {
    if (currentUserRole === 'read_only' || currentUserRole === 'assistant_educator') return;
    setIsManual(!isManual);
    if (isManual) {
      // Reverting to AI's suggestion
      setFinalPoints(aiPts);
      setFeedback(sub.aiFeedback || "");
    }
  };

  return (
    <div className="border-2 border-slate-100 rounded-xl p-5 relative bg-white">
      <div className="flex justify-between items-start mb-4">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
           Challenge: <span className="font-mono text-slate-600">{sub.challengeId}</span>
        </div>
        <div className="flex items-center gap-2">
           <span className="text-xs font-bold text-slate-500">Edit Settings</span>
           <button 
             onClick={handleToggle}
             disabled={currentUserRole !== 'main_educator'}
             className={`w-10 h-5 rounded-full relative transition-colors ${isManual ? 'bg-indigo-600' : 'bg-slate-200'} disabled:opacity-50 disabled:cursor-not-allowed`}
             title={currentUserRole !== 'main_educator' ? "Only Main Educators can override AI" : ""}
           >
             <div className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all ${isManual ? 'left-5' : 'left-0.5'}`} />
           </button>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
         <div>
            <div className="text-xs font-bold text-slate-500 mb-2">Native Input</div>
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-slate-800 min-h-24">
              {sub.nativeAnswer}
            </div>
         </div>
         <div>
            <div className="text-xs font-bold text-indigo-600 flex items-center gap-1 mb-2">AI Translation & Feedback</div>
            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 text-indigo-900 min-h-24 flex flex-col gap-2">
              <div>
                <p className="font-medium text-indigo-950">{sub.translatedAnswer || <em className="text-indigo-300">Evaluating...</em>}</p>
                {sub.simplifiedTranslation && (
                  <div className="mt-2 text-sm bg-white/50 p-2 rounded-md border border-indigo-100/50">
                     <span className="font-bold text-indigo-400 text-[10px] uppercase block mb-1">Simplified Version:</span>
                     <span className="text-indigo-800">{sub.simplifiedTranslation}</span>
                  </div>
                )}
              </div>
              {sub.aiFeedback && (
                <div className="mt-auto border-t border-indigo-100/50 pt-2 text-sm italic text-indigo-700">
                  {sub.aiFeedback}
                </div>
              )}
              {sub.aiReasoning && (
                <div className="mt-2 border-t border-indigo-200 pt-2 text-xs text-indigo-800 bg-indigo-100/50 p-2 rounded">
                  <span className="font-bold block uppercase text-[10px] text-indigo-500 mb-1">AI Reasoning (Educator Only)</span>
                  {sub.aiReasoning}
                </div>
              )}
            </div>
         </div>
      </div>
      
      <div className="pt-4 border-t border-slate-100">
         {isManual ? (
            <div className="space-y-4 mb-4">
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Final Points</label>
                 <input 
                   type="number" 
                   value={finalPoints} 
                   onChange={(e) => setFinalPoints(Number(e.target.value))} 
                   className="w-24 border-2 border-slate-200 rounded-lg px-3 py-1 font-mono font-bold focus:border-indigo-500 focus:outline-none" 
                 />
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Educator Feedback (sent to child)</label>
                 <textarea 
                   value={feedback} 
                   onChange={(e) => setFeedback(e.target.value)} 
                   className="w-full border-2 border-slate-200 rounded-lg p-3 text-sm focus:border-indigo-500 focus:outline-none resize-none h-20"
                 />
              </div>
            </div>
         ) : null}

         <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-sm font-medium text-slate-500">
              {isManual 
                ? <span className="text-indigo-600 font-bold flex items-center gap-2"><FileEdit size={14}/> Manual override active</span> 
                : <span className="text-emerald-600 font-bold flex items-center gap-2"><Trophy size={14}/> AI suggestion active</span>}
            </div>
            
            <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
               <div className="text-right">
                 <div className="text-[10px] uppercase font-bold text-slate-400">Final Points</div>
                 <div className="text-xl font-bold font-mono text-amber-500 flex items-center gap-2">
                    {isManual && finalPoints !== aiPts && <span className="line-through text-slate-300 text-sm">{aiPts}</span>}
                    {finalPoints}
                 </div>
               </div>
               <button 
                 onClick={() => onApprove(sub, finalPoints, feedback)} 
                 disabled={currentUserRole === 'read_only'}
                 title={currentUserRole === 'read_only' ? "Read-only observers cannot approve" : ""}
                 className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors"
               >
                 Approve & Award <CheckCircle size={16} />
               </button>
            </div>
         </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------
// STAGES & CHALLENGES MANAGER
// ----------------------------------------------------------------------

function StagesManager({ educatorId }: { educatorId: string }) {
  const [stages, setStages] = useState<Stage[]>([]);
  const [challenges, setChallenges] = useState<Record<string, Challenge[]>>({});
  
  useEffect(() => {
    load();
  }, []);

  const load = async () => {
     const s = await getStages();
     setStages(s);
     
     const chals: Record<string, Challenge[]> = {};
     for (const st of s) {
        chals[st.stageId] = await getChallengesForStage(st.stageId);
     }
     setChallenges(chals);
  }

  return (
    <div className="space-y-8 animate-in fade-in">
       <div>
         <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Curriculum</h2>
         <p className="text-slate-500">Manage learning stages and their associated challenges.</p>
       </div>
       <div className="space-y-6">
         {stages.map(st => (
            <div key={st.stageId} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
               <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                 <div>
                   <h3 className="font-bold text-lg text-slate-800">{st.title}</h3>
                   <p className="text-sm text-slate-500">{st.description}</p>
                 </div>
                 <div className="font-mono text-xs font-bold text-slate-400 bg-white px-2 justify-center rounded border border-slate-100 h-6 items-center flex">STAGE {st.orderIndex}</div>
               </div>
               <div className="p-6 space-y-3">
                 <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-4">Challenges</h4>
                 {challenges[st.stageId]?.length === 0 ? <p className="text-sm text-slate-400 italic">No challenges.</p> : null}
                 {challenges[st.stageId]?.map(ch => (
                    <div key={ch.challengeId} className="flex items-center justify-between p-3 border border-slate-100 rounded-lg hover:border-indigo-100 transition-colors">
                       <div className="flex gap-4 items-center">
                          <div className="w-8 h-8 rounded bg-indigo-50 text-indigo-500 flex items-center justify-center font-bold text-xs uppercase">{ch.type.substring(0,3)}</div>
                          <span className="font-medium text-slate-700">{ch.prompt}</span>
                       </div>
                       <div className="font-mono text-xs font-bold text-amber-500">{ch.basePoints} pts</div>
                    </div>
                 ))}
                 <button className="text-sm font-bold text-indigo-600 flex items-center gap-1 mt-4 hover:text-indigo-800 transition-colors">
                    <Plus size={14} /> Add Challenge
                 </button>
               </div>
            </div>
         ))}
       </div>
    </div>
  )
}

// ----------------------------------------------------------------------
// AUDIT LOGS
// ----------------------------------------------------------------------

function AuditLogViewer({ educatorId }: { educatorId: string }) {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    getAuditLogs(educatorId).then(setLogs);
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in">
       <div>
         <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Audit Logs</h2>
         <p className="text-slate-500">Security and progression activity history.</p>
       </div>
       <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
         <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500">
               <tr>
                 <th className="px-6 py-4">Timestamp</th>
                 <th className="px-6 py-4">Action</th>
                 <th className="px-6 py-4">Target ID</th>
               </tr>
            </thead>
            <tbody>
               {logs.length === 0 && (
                 <tr><td colSpan={3} className="text-center py-8 text-slate-400">No recent activity.</td></tr>
               )}
               {logs.map(log => (
                 <tr key={log.logId} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="px-6 py-4 font-mono text-slate-500 text-xs">
                      {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString() : 'Just now'}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800">{log.action}</td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">{log.targetId}</td>
                 </tr>
               ))}
            </tbody>
         </table>
       </div>
    </div>
  )
}

// ----------------------------------------------------------------------
// REPORTS DASHBOARD
// ----------------------------------------------------------------------

function ReportsDashboard({ educatorId }: { educatorId: string }) {
  const [children, setChildren] = useState<ChildStats[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getChildrenForEducator(educatorId), getStages()]).then(([c, s]) => {
      setChildren(c);
      setStages(s);
      setLoading(false);
    });
  }, [educatorId]);

  if (loading) return <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>;

  // Prepare chart data: Count how many children are in each stage
  const stageDistribution = stages.map(st => {
     return {
        name: st.title.split(' ')[0], // short name
        count: children.filter(c => c.currentStageId === st.stageId).length
     };
  });

  const totalPoints = children.reduce((sum, c) => sum + c.points, 0);

  // Analytics logic
  // Top Improvements: highest level/points
  const topImprovements = [...children].sort((a, b) => b.points - a.points).slice(0, 3);
  
  // Needs Attention / Low Engagement: lowest points or stuck in early stages
  const needsAttention = [...children].sort((a, b) => a.points - b.points).slice(0, 3);

  return (
    <div className="space-y-8 animate-in fade-in">
       <div>
         <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Institutional Dashboard</h2>
         <p className="text-slate-500">Overview of student progress, engagement, and risk indicators.</p>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
             <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                   <Users size={24} />
                </div>
                <div>
                   <div className="text-sm font-bold text-slate-500 uppercase">Total Students</div>
                   <div className="text-3xl font-black text-slate-900">{children.length}</div>
                </div>
             </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
             <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                   <TrendingUp size={24} />
                </div>
                <div>
                   <div className="text-sm font-bold text-slate-500 uppercase">Avg. Points</div>
                   <div className="text-3xl font-black text-slate-900">{children.length ? Math.round(totalPoints / children.length) : 0}</div>
                </div>
             </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
             <div className="absolute top-0 right-0 p-4 opacity-10">
                <Trophy size={64} />
             </div>
             <div className="flex items-center gap-4 relative z-10">
                <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                   <CheckCircle size={24} />
                </div>
                <div>
                   <div className="text-sm font-bold text-slate-500 uppercase">AI Recommendation</div>
                   <div className="text-sm font-medium text-slate-700 mt-1">
                      {children.length > 0 ? "Focus on vocabulary practice; progress is steady." : "Add students to generate insights."}
                   </div>
                </div>
             </div>
          </div>
       </div>

       {/* Risk Indicators & Insights Section */}
       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white p-6 rounded-2xl border border-rose-100 shadow-sm relative">
             <div className="absolute top-0 left-0 w-1 h-full bg-rose-500 rounded-l-2xl"></div>
             <h3 className="font-bold text-lg text-slate-800 mb-6 flex items-center gap-2"><Activity size={20} className="text-rose-500"/> Children Needing Attention</h3>
             
             {needsAttention.length > 0 ? (
               <div className="space-y-4">
                  {needsAttention.map(child => (
                     <div key={child.childId} className="flex items-center justify-between p-3 bg-rose-50 rounded-xl border border-rose-100">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-lg shadow-sm border border-rose-100">👦</div>
                           <div>
                              <div className="font-bold text-slate-800">{child.name}</div>
                              <div className="text-xs text-rose-600 font-medium">Low engagement / Stuck on {child.currentStageId.split('_')[0]}</div>
                           </div>
                        </div>
                        <button className="text-sm font-bold text-indigo-600 hover:text-indigo-700">Review</button>
                     </div>
                  ))}
               </div>
             ) : (
                <div className="text-slate-500 text-sm italic">All students are currently engaged and on track.</div>
             )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm relative">
             <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500 rounded-l-2xl"></div>
             <h3 className="font-bold text-lg text-slate-800 mb-6 flex items-center gap-2"><Trophy size={20} className="text-emerald-500"/> Top Improvements</h3>
             
             {topImprovements.length > 0 ? (
               <div className="space-y-4">
                  {topImprovements.map(child => (
                     <div key={child.childId} className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-lg shadow-sm border border-emerald-100">👧</div>
                           <div>
                              <div className="font-bold text-slate-800">{child.name}</div>
                              <div className="text-xs text-emerald-600 font-medium">Earned {child.points} points • Level {child.level}</div>
                           </div>
                        </div>
                        <button className="text-sm font-bold text-indigo-600 hover:text-indigo-700">View</button>
                     </div>
                  ))}
               </div>
             ) : (
                <div className="text-slate-500 text-sm italic">Add students to see top improvements.</div>
             )}
          </div>
       </div>

       <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-lg text-slate-800 mb-6 flex items-center gap-2"><BarChart3 size={20} className="text-indigo-500"/> Students per Stage</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageDistribution} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
       </div>
    </div>
  );
}

// ----------------------------------------------------------------------
// TEAM ROLES MANAGER
// ----------------------------------------------------------------------
function TeamRolesManager({ educatorId }: { educatorId: string }) {
  // In a real app, this would fetch from a 'users', 'educators', or 'team' collection.
  // We'll simulate it for the UI/UX requirement.
  const [team, setTeam] = useState([
    { id: '1', name: 'Nafiel (You)', role: 'main_educator', email: 'nafieljayidi@gmail.com' },
    { id: '2', name: 'Sarah Jenkins', role: 'assistant_educator', email: 'sarah@example.com' },
    { id: '3', name: 'Director Marcus', role: 'read_only', email: 'marcus@example.com' },
  ]);

  return (
    <div className="space-y-8 animate-in fade-in">
       <div>
         <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Team Roles & Permissions</h2>
         <p className="text-slate-500">Manage who has access to your institution's center and what they can do.</p>
       </div>

       <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
         <div className="flex justify-between items-center mb-6">
           <h3 className="font-bold text-lg text-slate-800">Educators & Staff</h3>
           <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors text-sm">
             <Plus size={16} /> Invite Member
           </button>
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-sm font-bold text-slate-500 uppercase tracking-widest bg-slate-50">
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {team.map((member) => (
                  <tr key={member.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-slate-800">{member.name}</div>
                    </td>
                    <td className="p-4 text-slate-500 text-sm">{member.email}</td>
                    <td className="p-4">
                      <select 
                        value={member.role}
                        onChange={(e) => setTeam(team.map(t => t.id === member.id ? {...t, role: e.target.value} : t))}
                        className={`text-sm font-bold px-3 py-1.5 rounded-lg border-2 appearance-none cursor-pointer focus:outline-none 
                           ${member.role === 'main_educator' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 
                             member.role === 'assistant_educator' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 
                             'bg-slate-100 border-slate-200 text-slate-600'}`
                        }
                      >
                         <option value="main_educator">Main Educator</option>
                         <option value="assistant_educator">Assistant Educator</option>
                         <option value="read_only">Read-Only (Observer)</option>
                      </select>
                    </td>
                    <td className="p-4 text-right">
                       {member.role !== 'main_educator' && (
                         <button className="text-rose-500 hover:bg-rose-50 p-2 rounded-lg transition-colors">
                            <Trash2 size={16} />
                         </button>
                       )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
         </div>

         <div className="mt-8 bg-slate-50 rounded-xl p-4 border border-slate-100">
            <h4 className="font-bold text-slate-700 text-sm uppercase mb-3">Permission Breakdown</h4>
            <ul className="space-y-2 text-sm text-slate-600">
               <li className="flex items-center gap-2"><span className="text-indigo-500 font-bold w-32 py-1 bg-indigo-50 text-center rounded-md text-[10px] uppercase">Main Educator</span> Can manage team, edit stages, approve AI points with manual overrides.</li>
               <li className="flex items-center gap-2"><span className="text-emerald-500 font-bold w-32 py-1 bg-emerald-50 text-center rounded-md text-[10px] uppercase">Assistant Educator</span> Can approve submissions and view reports, but cannot override AI points manually.</li>
               <li className="flex items-center gap-2"><span className="text-slate-500 font-bold w-32 py-1 bg-slate-100 text-center rounded-md text-[10px] uppercase">Read-Only</span> Can only view reports, dashboards, and audit logs. Cannot modify data or approve submissions.</li>
            </ul>
         </div>
       </div>
    </div>
  );
}

