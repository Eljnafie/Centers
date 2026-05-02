import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { seedDatabase } from './lib/seed';
import { getDoc, doc } from 'firebase/firestore';
import EducatorPortal from './components/Educator/EducatorPortal';
import ChildPortal from './components/Child/ChildPortal';
import { Loader2, Star, LogOut } from 'lucide-react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';

function AuthHandler() {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);
        const userDoc = await getDoc(doc(db, "users", u.uid));
        if (!userDoc.exists()) {
          // If first sign in, implicitly make them educator and seed
          await seedDatabase(u.uid, u.email || 'unknown');
          setRole("educator");
          if (location.pathname === '/') navigate('/educator/dashboard');
        } else {
          const userRole = userDoc.data()?.role;
          setRole(userRole);
          const testChildDoc = await getDoc(doc(db, "children", "child_123"));
          if (!testChildDoc.exists()) {
             await seedDatabase(u.uid, u.email || 'unknown');
          }
          if (location.pathname === '/' || location.pathname === '') {
            navigate(userRole === 'educator' ? '/educator/dashboard' : '/child/dashboard');
          }
        }
      } else {
        setUser(null);
        setRole(null);
        if (location.pathname !== '/') navigate('/');
      }
      setLoading(false);
    });
    return unsub;
  }, [navigate]);

  if (loading) return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-indigo-600" /></div>;

  const login = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full text-center">
          <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
            <Star className="w-8 h-8 text-indigo-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">EduQuest AI</h1>
          <p className="text-slate-500 mb-8 max-w-xs mx-auto">Adaptive language learning platform driven by AI</p>
          <button onClick={login} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors">
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const isMockEducatorTestingChild = user.email && (!user.email.includes("@temp.eduquest"));
  const childIdToPass = (role === 'child' && isMockEducatorTestingChild) ? "child_123" : user.uid;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <Star className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">EduQuest</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-slate-500 hidden sm:block">{user.email} ({role})</span>
            <button onClick={() => auth.signOut()} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors cursor-pointer relative top-0 hover:scale-110">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>
      
      <main className="flex-grow p-4 md:p-8 max-w-6xl mx-auto w-full flex flex-col">
        <Routes>
          {role === 'educator' ? (
            <>
              <Route path="/educator/*" element={<div className="-mx-4 -mt-4 md:-mx-8 md:-mt-8 flex-grow flex"><EducatorPortal educatorId={user.uid} /></div>} />
              <Route path="*" element={<Navigate to="/educator/dashboard" />} />
            </>
          ) : (
            <>
              <Route path="/child/*" element={<ChildPortal childId={childIdToPass} />} />
              <Route path="*" element={<Navigate to="/child/dashboard" />} />
            </>
          )}
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthHandler />
    </BrowserRouter>
  );
}

