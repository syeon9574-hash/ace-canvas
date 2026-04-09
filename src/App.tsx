import React, { useState, useEffect } from 'react';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy,
  addDoc,
  serverTimestamp,
  getDoc,
  getDocs
} from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, signOut, signInAnonymously } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Palette, 
  Users, 
  Play, 
  Send, 
  Vote, 
  Trophy, 
  LogOut, 
  Plus, 
  Image as ImageIcon,
  Timer,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  Sparkles,
  Mic,
  QrCode,
  Home,
  AlertCircle
} from 'lucide-react';
import { auth, db, storage } from './lib/firebase';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { cn, generateSessionCode } from './lib/utils';
import { getAIFeedback, generateAIImage } from './lib/gemini';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';

// --- Components ---

const Button = ({ className, variant = 'primary', ...props }: any) => {
  const variants = {
    primary: 'bg-pastel-blue text-white hover:bg-blue-400',
    secondary: 'bg-pastel-pink text-white hover:bg-pink-400',
    outline: 'border-2 border-pastel-blue text-pastel-blue hover:bg-blue-50',
    ghost: 'text-gray-500 hover:bg-gray-100',
  };
  return (
    <button 
      className={cn(
        'px-6 py-3 rounded-2xl font-semibold transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2',
        variants[variant as keyof typeof variants],
        className
      )} 
      {...props} 
    />
  );
};

const Card = ({ children, className }: any) => (
  <div className={cn('bg-white/80 backdrop-blur-md rounded-3xl p-8 shadow-xl border border-white/20', className)}>
    {children}
  </div>
);

// --- Views ---

const LoginView = () => {
  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login Error:", error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-pastel-blue/20 via-white to-pastel-pink/20">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-8 max-w-md w-full"
      >
        <div className="flex justify-center">
          <div className="p-6 bg-white rounded-full shadow-2xl">
            <Palette className="w-16 h-16 text-pastel-blue" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-5xl font-bold tracking-tight text-gray-800">ACE CANVAS <span className="text-xs text-gray-400 font-normal">v1.0.5</span></h1>
          <p className="text-gray-500 text-lg">실시간 게임형 미술 감상 교육 플랫폼</p>
        </div>
        
        <div className="grid gap-4">
          <Button onClick={handleLogin} className="w-full py-6 text-xl">
            Google 계정으로 시작하기
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const LandingView = ({ onSelectRole }: { onSelectRole: (role: 'teacher' | 'student') => void }) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-pastel-blue/20 via-white to-pastel-pink/20">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-8 max-w-md w-full"
      >
        <div className="flex justify-center">
          <div className="p-6 bg-white rounded-full shadow-2xl">
            <Palette className="w-16 h-16 text-pastel-blue" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-5xl font-bold tracking-tight text-gray-800">ACE CANVAS <span className="text-xs text-gray-400 font-normal">v1.0.5</span></h1>
          <p className="text-gray-500 text-lg">실시간 게임형 미술 감상 교육 플랫폼</p>
        </div>
        
        <div className="grid gap-4">
          <Button onClick={() => onSelectRole('teacher')} className="w-full py-8 text-2xl">
            <Users className="w-8 h-8" /> 교사로 시작하기
          </Button>
          <Button onClick={() => onSelectRole('student')} variant="secondary" className="w-full py-8 text-2xl">
            <Palette className="w-8 h-8" /> 학생으로 참여하기
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const MASTERPIECES = [
  {
    title: '별이 빛나는 밤',
    artist: '빈센트 반 고흐',
    url: 'https://images.unsplash.com/photo-1541185933-ef5d8ed016c2?q=80&w=2070&auto=format&fit=crop'
  },
  {
    title: '진주 귀걸이를 한 소녀',
    artist: '요하네스 페르메이르',
    url: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?q=80&w=1945&auto=format&fit=crop'
  },
  {
    title: '기억의 지속',
    artist: '살바도르 달리',
    url: 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?q=80&w=2070&auto=format&fit=crop'
  },
  {
    title: '절규',
    artist: '에드바르 뭉크',
    url: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?q=80&w=2038&auto=format&fit=crop'
  }
];

const TeacherDashboard = ({ onGoHome, onJoinGame }: { onGoHome: () => void, onJoinGame: (id: string) => void }) => {
  const { user, profile } = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newArtwork, setNewArtwork] = useState<File | null>(null);
  const [artworkInfo, setArtworkInfo] = useState({ title: '', artist: '' });
  const [hasAutoCreated, setHasAutoCreated] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'sessions'), where('teacherId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSessions(sessionList);
      
      // Auto-create a session if none exist and we haven't tried yet
      if (sessionList.length === 0 && !hasAutoCreated && !isCreating) {
        handleQuickStart();
        setHasAutoCreated(true);
      }
    });
    return unsubscribe;
  }, [user, hasAutoCreated]);

  const handleQuickStart = async () => {
    setIsCreating(true);
    try {
      const randomArt = MASTERPIECES[Math.floor(Math.random() * MASTERPIECES.length)];
      const code = generateSessionCode();
      await addDoc(collection(db, 'sessions'), {
        code,
        teacherId: user?.uid,
        teacherName: profile?.displayName,
        status: 'waiting',
        artworkUrl: randomArt.url,
        artworkTitle: randomArt.title,
        artworkArtist: randomArt.artist,
        currentRound: 1,
        timer: 180,
        createdAt: serverTimestamp()
      });
      setIsCreating(false);
    } catch (error) {
      console.error("Quick Start Error:", error);
      setIsCreating(false);
    }
  };

  const handleCreateSession = async () => {
    if (!newArtwork || !artworkInfo.title) return;
    setIsCreating(true);
    try {
      const artworkRef = ref(storage, `artworks/${Date.now()}_${newArtwork.name}`);
      await uploadBytes(artworkRef, newArtwork);
      const artworkUrl = await getDownloadURL(artworkRef);

      const code = generateSessionCode();
      await addDoc(collection(db, 'sessions'), {
        code,
        teacherId: user?.uid,
        teacherName: profile?.displayName,
        status: 'waiting',
        artworkUrl,
        artworkTitle: artworkInfo.title,
        artworkArtist: artworkInfo.artist,
        currentRound: 1,
        timer: 180,
        createdAt: serverTimestamp()
      });
      setIsCreating(false);
      setNewArtwork(null);
      setArtworkInfo({ title: '', artist: '' });
    } catch (error) {
      console.error("Create Session Error:", error);
      setIsCreating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-12">
      <header className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div 
            className="p-3 bg-pastel-blue rounded-2xl shadow-lg cursor-pointer hover:scale-105 transition-transform"
            onClick={onGoHome}
          >
            <Home className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800">교사 대시보드</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-gray-600 font-medium">{profile?.displayName} 선생님</span>
          <Button variant="ghost" onClick={() => signOut(auth)}><LogOut className="w-5 h-5" /></Button>
        </div>
      </header>

      <div className="grid md:grid-cols-3 gap-8">
        <Card className="md:col-span-1 space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Plus className="text-pastel-blue" /> 새 세션 만들기
          </h2>
          <div className="space-y-4">
            <Button 
              variant="outline" 
              className="w-full py-4 border-dashed border-2 border-pastel-blue text-pastel-blue hover:bg-blue-50"
              onClick={handleQuickStart}
              disabled={isCreating}
            >
              <Sparkles className="w-5 h-5" /> 랜덤 명화로 바로 시작
            </Button>
            
            <div className="relative flex items-center gap-4 py-2">
              <div className="flex-1 h-px bg-gray-200"></div>
              <span className="text-xs text-gray-400 font-bold uppercase tracking-widest">또는 직접 업로드</span>
              <div className="flex-1 h-px bg-gray-200"></div>
            </div>

            <div 
              className="aspect-video border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-gray-50 transition-colors overflow-hidden relative"
              onClick={() => document.getElementById('artwork-upload')?.click()}
            >
              {newArtwork ? (
                <img src={URL.createObjectURL(newArtwork)} className="w-full h-full object-cover" />
              ) : (
                <>
                  <ImageIcon className="w-10 h-10 text-gray-300" />
                  <span className="text-sm text-gray-400">명화 이미지 업로드</span>
                </>
              )}
              <input 
                id="artwork-upload" 
                type="file" 
                className="hidden" 
                accept="image/*"
                onChange={(e) => setNewArtwork(e.target.files?.[0] || null)}
              />
            </div>
            <input 
              placeholder="작품 제목" 
              className="w-full p-4 rounded-xl bg-gray-50 border-none focus:ring-2 focus:ring-pastel-blue"
              value={artworkInfo.title}
              onChange={(e) => setArtworkInfo({ ...artworkInfo, title: e.target.value })}
            />
            <input 
              placeholder="작가 이름" 
              className="w-full p-4 rounded-xl bg-gray-50 border-none focus:ring-2 focus:ring-pastel-blue"
              value={artworkInfo.artist}
              onChange={(e) => setArtworkInfo({ ...artworkInfo, artist: e.target.value })}
            />
            <Button 
              className="w-full py-4" 
              onClick={handleCreateSession}
              disabled={isCreating || !newArtwork || !artworkInfo.title}
            >
              {isCreating ? '생성 중...' : '세션 생성'}
            </Button>
          </div>
        </Card>

        <div className="md:col-span-2 space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Timer className="text-pastel-pink" /> 진행 중인 세션
          </h2>
          <div className="grid gap-4">
            {sessions.map(session => (
              <Card key={session.id} className="p-6 flex items-center justify-between group">
                <div className="flex items-center gap-6">
                  <img src={session.artworkUrl} className="w-20 h-20 rounded-xl object-cover shadow-md" />
                  <div>
                    <h3 className="font-bold text-lg">{session.artworkTitle}</h3>
                    <p className="text-gray-400 text-sm">{session.artworkArtist}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="px-3 py-1 bg-pastel-blue/10 text-pastel-blue rounded-full text-xs font-bold">
                        코드: {session.code}
                      </span>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold",
                        session.status === 'waiting' ? "bg-yellow-100 text-yellow-600" : "bg-green-100 text-green-600"
                      )}>
                        {session.status === 'waiting' ? '대기 중' : '진행 중'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => {
                      const url = `${window.location.origin}/join?code=${session.code}`;
                      navigator.clipboard.writeText(url);
                      alert('참여 링크가 복사되었습니다!');
                    }}
                  >
                    <QrCode className="w-4 h-4" />
                  </Button>
                  <Button onClick={() => onJoinGame(session.id)}>
                    입장하기 <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const StudentDashboard = ({ onGoHome, onJoinGame }: { onGoHome: () => void, onJoinGame: (id: string) => void }) => {
  const { user, profile } = useAuth();
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (codeParam && codeParam.length === 6) {
      setCode(codeParam.toUpperCase());
    }
  }, []);

  const handleJoin = async () => {
    setError('');
    if (code.length !== 6) {
      setError('6자리 코드를 입력해주세요.');
      return;
    }
    if (!nickname.trim()) {
      setError('닉네임을 입력해주세요.');
      return;
    }

    setIsJoining(true);
    try {
      // 1. Handle existing session/role conflict
      if (user && profile?.role === 'teacher') {
        await signOut(auth);
      }

      // 2. Sign in anonymously if not already logged in
      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          const cred = await signInAnonymously(auth);
          currentUser = cred.user;
        } catch (authErr: any) {
          console.error("Auth Error Code:", authErr.code);
          if (authErr.code === 'auth/operation-not-allowed' || authErr.code === 'auth/admin-restricted-operation') {
            throw new Error('Firebase 설정이 필요합니다: Firebase 콘솔의 [Authentication] > [Sign-in method] 메뉴에서 "익명(Anonymous)" 로그인을 [사용 설정]으로 변경해주세요.');
          }
          throw authErr;
        }
      }

      // 3. Check if session exists
      const q = query(collection(db, 'sessions'), where('code', '==', code));
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        setError('유효하지 않은 코드입니다. 다시 확인해주세요.');
        setIsJoining(false);
        return;
      }
      const sessionDoc = snapshot.docs[0];
      const sessionId = sessionDoc.id;
      const sessionData = sessionDoc.data();

      if (sessionData.status === 'finished') {
        setError('이미 종료된 세션입니다.');
        setIsJoining(false);
        return;
      }

      // 4. Set nickname in profile
      await setDoc(doc(db, 'users', currentUser.uid), {
        uid: currentUser.uid,
        displayName: nickname.trim(),
        role: 'student',
        updatedAt: serverTimestamp()
      });

      // 5. Join game
      onJoinGame(sessionId);
    } catch (err: any) {
      console.error("Join Error Details:", err);
      setError(err.message || '참여 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-pastel-pink/10 via-white to-pastel-blue/10 relative">
      <div className="absolute top-8 left-8 flex items-center gap-4">
        <div 
          className="p-2 bg-white rounded-xl shadow-sm cursor-pointer hover:bg-gray-50 transition-colors"
          onClick={onGoHome}
        >
          <Home className="w-6 h-6 text-pastel-blue" />
        </div>
        {profile && (
          <div className="flex items-center gap-4">
            <span className="text-gray-600 font-medium">{profile.displayName} 학생</span>
            <Button variant="ghost" onClick={() => signOut(auth)}><LogOut className="w-5 h-5" /></Button>
          </div>
        )}
      </div>
      <Card className="max-w-md w-full space-y-8 text-center">
        <div className="flex justify-center">
          <div className="p-4 bg-pastel-pink rounded-2xl shadow-lg">
            <Palette className="w-10 h-10 text-white" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">학생 참여하기</h1>
          <p className="text-gray-400">코드를 입력하고 닉네임으로 시작하세요</p>
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-left block text-sm font-bold text-gray-500 ml-1">참여 코드</label>
            <input 
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="ABCDEF"
              className="w-full text-center text-4xl font-bold tracking-widest p-6 rounded-2xl bg-gray-50 border-none focus:ring-4 focus:ring-pastel-pink/20"
            />
          </div>
          <div className="space-y-2">
            <label className="text-left block text-sm font-bold text-gray-500 ml-1">닉네임</label>
            <input 
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="멋진 화가"
              className="w-full p-4 rounded-2xl bg-gray-50 border-none focus:ring-4 focus:ring-pastel-pink/20 text-lg font-medium"
            />
          </div>
          <Button 
            variant="secondary" 
            className="w-full py-5 text-xl"
            onClick={handleJoin}
            disabled={isJoining}
          >
            {isJoining ? '참여 중...' : '참여하기'}
          </Button>
          {error && <p className="text-red-500 text-sm">{error}</p>}
        </div>
      </Card>
    </div>
  );
};

const GameView = ({ sessionId, onGoHome, onJoinGame }: { sessionId: string, onGoHome: () => void, onJoinGame: (id: string) => void }) => {
  const { user, profile } = useAuth();
  const [session, setSession] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [mySubmission, setMySubmission] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [participants, setParticipants] = useState<any[]>([]);
  const [nickname, setNickname] = useState('');
  const [isSettingNickname, setIsSettingNickname] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);

  useEffect(() => {
    const unsubSession = onSnapshot(doc(db, 'sessions', sessionId), (doc) => {
      if (doc.exists()) {
        setSession({ id: doc.id, ...doc.data() });
      }
    });

    const unsubSubmissions = onSnapshot(collection(db, 'sessions', sessionId, 'submissions'), (snapshot) => {
      setSubmissions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubParticipants = onSnapshot(collection(db, 'sessions', sessionId, 'participants'), (snapshot) => {
      setParticipants(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubSession();
      unsubSubmissions();
      unsubParticipants();
    };
  }, [sessionId]);

  useEffect(() => {
    if (user && profile && session) {
      setDoc(doc(db, 'sessions', sessionId, 'participants', user.uid), {
        uid: user.uid,
        displayName: profile.displayName,
        joinedAt: new Date().toISOString()
      });
    }
  }, [sessionId, user, profile, session]);

  const handleStartGame = async () => {
    await updateDoc(doc(db, 'sessions', sessionId), { status: 'round1' });
  };

  const handleSubmit = async () => {
    if (!mySubmission || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'sessions', sessionId, 'submissions'), {
        sessionId,
        studentId: user?.uid,
        studentName: profile?.displayName,
        round: session.currentRound,
        text: mySubmission,
        votes: 0,
        createdAt: new Date().toISOString()
      });
      setMySubmission('');
      setIsSubmitting(false);
    } catch (error) {
      console.error("Submit Error:", error);
      setIsSubmitting(false);
    }
  };

  const handleVote = async (submissionId: string) => {
    const subRef = doc(db, 'sessions', sessionId, 'submissions', submissionId);
    const subSnap = await getDoc(subRef);
    if (subSnap.exists()) {
      await updateDoc(subRef, { votes: (subSnap.data().votes || 0) + 1 });
    }
  };

  const processWinnerAI = async (winnerId: string, artworkTitle: string, text: string) => {
    try {
      console.log(`[AI] Processing started for ${winnerId}`);
      // Set a temporary "processing" state to avoid duplicate runs
      await updateDoc(doc(db, 'sessions', sessionId, 'submissions', winnerId), {
        aiFeedback: "AI가 분석을 시작했습니다...",
        aiImageUrl: "PROCESSING"
      });

      const feedback = await getAIFeedback(artworkTitle, text);
      const aiImage = await generateAIImage(text);
      
      await updateDoc(doc(db, 'sessions', sessionId, 'submissions', winnerId), {
        aiFeedback: feedback,
        aiImageUrl: aiImage
      });
      console.log(`[AI] Processing completed for ${winnerId}`);
    } catch (err: any) {
      console.error("[AI] Processing Error:", err);
      await updateDoc(doc(db, 'sessions', sessionId, 'submissions', winnerId), {
        aiFeedback: `오류 발생: ${err.message || '알 수 없는 오류'}. 재시도 버튼을 눌러주세요.`,
        aiImageUrl: `ERROR: ${err.message || '엔진 오류'}`
      });
    }
  };

  const handleNextPhase = async () => {
    const phases: any = {
      'round1': 'voting1',
      'voting1': 'round2',
      'round2': 'voting2',
      'round2': 'voting2',
      'voting2': 'finished'
    };
    const nextStatus = phases[session?.status];
    if (!nextStatus) return;

    if (nextStatus === 'finished') {
      const sorted = [...submissions].sort((a, b) => b.votes - a.votes);
      const winner = sorted[0];
      
      if (winner && !session.winnerId) {
        await updateDoc(doc(db, 'sessions', sessionId), { 
          winnerId: winner.id,
          status: nextStatus
        });
        // Start AI processing
        processWinnerAI(winner.id, session.artworkTitle, winner.text);
        return;
      }
    }

    await updateDoc(doc(db, 'sessions', sessionId), { 
      status: nextStatus,
      currentRound: nextStatus === 'round2' ? 2 : session.currentRound
    });
  };

  const handleRetryAI = async (winner: any) => {
    if (!isTeacher) return;
    processWinnerAI(winner.id, session.artworkTitle, winner.text);
  };

  const handleRestartGame = async () => {
    if (!isTeacher) return;
    setIsRestarting(true);
    try {
      const randomArt = MASTERPIECES[Math.floor(Math.random() * MASTERPIECES.length)];
      const code = generateSessionCode();
      const docRef = await addDoc(collection(db, 'sessions'), {
        code,
        teacherId: user?.uid,
        teacherName: profile?.displayName,
        status: 'waiting',
        artworkUrl: randomArt.url,
        artworkTitle: randomArt.title,
        artworkArtist: randomArt.artist,
        currentRound: 1,
        timer: 180,
        createdAt: serverTimestamp()
      });
      onJoinGame(docRef.id);
    } catch (error) {
      console.error("Restart Game Error:", error);
    } finally {
      setIsRestarting(false);
    }
  };

  const handleJoinAnonymously = async () => {
    if (!nickname.trim()) return;
    setIsSettingNickname(true);
    try {
      // 1. Handle existing session/role conflict
      if (user && profile?.role === 'teacher') {
        await signOut(auth);
      }

      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          const cred = await signInAnonymously(auth);
          currentUser = cred.user;
        } catch (authErr: any) {
          if (authErr.code === 'auth/operation-not-allowed' || authErr.code === 'auth/admin-restricted-operation') {
            throw new Error('Firebase 설정이 필요합니다: Firebase 콘솔의 [Authentication] > [Sign-in method] 메뉴에서 "익명(Anonymous)" 로그인을 [사용 설정]으로 변경해주세요.');
          }
          throw authErr;
        }
      }
      await setDoc(doc(db, 'users', currentUser.uid), {
        uid: currentUser.uid,
        displayName: nickname.trim(),
        role: 'student',
        updatedAt: serverTimestamp()
      });
    } catch (error: any) {
      console.error("Join Error:", error);
      alert(error.message || "참여 중 오류가 발생했습니다.");
    } finally {
      setIsSettingNickname(false);
    }
  };

  if (!session) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  // If no profile (nickname) and not a teacher, show nickname input
  if (!profile && user?.uid !== session.teacherId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-pastel-blue/10 via-white to-pastel-pink/10">
        <Card className="max-w-md w-full space-y-6 text-center">
          <h2 className="text-2xl font-bold">참여할 닉네임을 입력하세요</h2>
          <input 
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="멋진 화가"
            className="w-full p-4 rounded-2xl bg-gray-50 border-none focus:ring-4 focus:ring-pastel-blue/20 text-lg"
          />
          <Button className="w-full py-4" onClick={handleJoinAnonymously} disabled={isSettingNickname}>
            {isSettingNickname ? '입장 중...' : '게임 입장하기'}
          </Button>
          <Button variant="ghost" onClick={onGoHome}>취소</Button>
        </Card>
      </div>
    );
  }

  const isTeacher = user?.uid === session.teacherId;

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex justify-between items-center bg-white p-6 rounded-3xl shadow-sm">
          <div className="flex items-center gap-4">
            <div 
              className="p-2 bg-pastel-blue/10 rounded-xl cursor-pointer hover:bg-pastel-blue/20 transition-colors"
              onClick={onGoHome}
            >
              <Home className="w-6 h-6 text-pastel-blue" />
            </div>
            <div className="flex items-center gap-4">
              <Palette className="text-pastel-blue w-8 h-8" />
              <div>
                <h1 className="text-2xl font-bold">{session.artworkTitle}</h1>
                <p className="text-gray-400 text-sm">{session.artworkArtist}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">참여 코드</span>
              <span className="text-xl font-black text-pastel-blue">{session.code}</span>
            </div>
            <div className="flex items-center gap-2 bg-gray-100 px-4 py-2 rounded-2xl">
              <Users className="w-5 h-5 text-gray-400" />
              <span className="font-bold">{participants.length}</span>
            </div>
            {isTeacher && (
              <Button 
                onClick={session.status === 'finished' ? onGoHome : handleNextPhase}
                variant={session.status === 'finished' ? 'outline' : 'default'}
              >
                {session.status === 'finished' ? (
                  <>대시보드로 돌아가기 <LogOut className="ml-2 w-4 h-4" /></>
                ) : (
                  <>다음 단계로 <ChevronRight className="ml-2 w-4 h-4" /></>
                )}
              </Button>
            )}
          </div>
        </header>

        <main className="grid lg:grid-cols-3 gap-8">
          {/* Left: Artwork & Info */}
          <div className="lg:col-span-2 space-y-8">
            <Card className="p-0 overflow-hidden">
              <div className="relative aspect-video">
                <img src={session.artworkUrl} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-8">
                  <div className="text-white space-y-2">
                    <span className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-wider">
                      {session.status}
                    </span>
                    <h2 className="text-3xl font-bold">{session.artworkTitle}</h2>
                  </div>
                </div>
              </div>
            </Card>

            {/* Game Logic Based on Status */}
            <AnimatePresence mode="wait">
              {session.status === 'waiting' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="text-center space-y-12 py-12 bg-white/50 rounded-3xl border-4 border-dashed border-pastel-blue/30"
                >
                  <div className="space-y-4">
                    <h2 className="text-2xl font-bold text-gray-600">학생들이 입장하고 있습니다...</h2>
                    <div className="flex justify-center">
                      <div className="p-8 bg-white rounded-3xl shadow-2xl border-8 border-pastel-blue/10">
                        <QRCodeSVG 
                          value={`${process.env.APP_URL || window.location.origin}/join?code=${session.code}`} 
                          size={240} 
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="inline-block px-12 py-6 bg-white rounded-3xl shadow-xl border-2 border-pastel-blue">
                      <p className="text-gray-400 text-sm mb-2 font-bold uppercase tracking-widest">참여 코드</p>
                      <h2 className="text-7xl font-black text-pastel-blue tracking-tighter">{session.code}</h2>
                    </div>
                    <p className="text-gray-500 text-lg">
                      {process.env.APP_URL || window.location.origin} 에 접속하여 코드를 입력하세요
                    </p>
                    <div className="flex justify-center gap-4">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          const url = `${process.env.APP_URL || window.location.origin}/join?code=${session.code}`;
                          navigator.clipboard.writeText(url);
                          alert('참여 링크가 복사되었습니다!');
                        }}
                      >
                        참여 링크 복사
                      </Button>
                    </div>
                  </div>

                  {isTeacher && (
                    <div className="pt-8">
                      <Button onClick={handleStartGame} className="px-16 py-8 text-3xl rounded-full shadow-2xl hover:scale-105 transition-transform">
                        <Play className="w-10 h-10 fill-current" /> 게임 시작하기
                      </Button>
                    </div>
                  )}
                </motion.div>
              )}

              {(session.status === 'round1' || session.status === 'round2') && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex justify-between items-center">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                      <MessageSquare className="text-pastel-blue" /> 작품을 묘사해 보세요
                    </h2>
                    <div className="flex items-center gap-2 text-pastel-pink font-bold">
                      <Timer className="w-5 h-5" /> 02:45
                    </div>
                  </div>
                  {!isTeacher && (
                    <div className="space-y-4">
                      <textarea 
                        value={mySubmission}
                        onChange={(e) => setMySubmission(e.target.value)}
                        placeholder="작품의 색감, 구도, 분위기 등을 자세히 설명해 보세요..."
                        className="w-full h-48 p-6 rounded-3xl bg-white border-none shadow-inner focus:ring-4 focus:ring-pastel-blue/20 text-lg resize-none"
                      />
                      <div className="flex justify-end gap-4">
                        <Button variant="outline"><Mic className="w-5 h-5" /> 음성 인식</Button>
                        <Button onClick={handleSubmit} disabled={!mySubmission || isSubmitting}>
                          <Send className="w-5 h-5" /> 제출하기
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {submissions.filter(s => s.round === session.currentRound).map(sub => (
                      <div key={sub.id} className="bg-white/50 p-4 rounded-2xl border border-white flex items-center gap-3">
                        <div className="w-10 h-10 bg-pastel-blue/10 rounded-full flex items-center justify-center">
                          <CheckCircle2 className="w-5 h-5 text-pastel-blue" />
                        </div>
                        <span className="font-medium text-gray-600">{sub.studentName}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {(session.status === 'voting1' || session.status === 'voting2') && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-6"
                >
                  <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Vote className="text-pastel-pink" /> 최고의 묘사를 선택하세요
                  </h2>
                  <div className="grid gap-4">
                    {submissions.filter(s => s.round === session.currentRound).map(sub => (
                      <Card key={sub.id} className="p-6 flex items-center justify-between hover:border-pastel-pink transition-colors">
                        <div className="space-y-2 flex-1">
                          <p className="text-lg leading-relaxed">{sub.text}</p>
                          <span className="text-sm text-gray-400">작성자: {sub.studentName}</span>
                        </div>
                        {!isTeacher && (
                          <Button variant="outline" onClick={() => handleVote(sub.id)}>
                            <Vote className="w-5 h-5" /> 투표하기 ({sub.votes})
                          </Button>
                        )}
                        {isTeacher && (
                          <div className="flex items-center gap-2 text-pastel-pink font-bold">
                            <Vote className="w-5 h-5" /> {sub.votes}표
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </motion.div>
              )}

              {session.status === 'finished' && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-12"
                >
                  <div className="text-center space-y-4">
                    <Trophy className="w-16 h-16 text-yellow-400 mx-auto" />
                    <h2 className="text-4xl font-bold">최종 결과</h2>
                  </div>
                  
                  {(() => {
                    const winner = session.winnerId 
                      ? submissions.find(s => s.id === session.winnerId)
                      : [...submissions].sort((a, b) => b.votes - a.votes)[0];
                    
                    if (!winner) {
                      return (
                        <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-gray-100">
                          <Palette className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                          <p className="text-gray-400 text-lg">참여한 학생이 없거나 제출된 묘사가 없습니다.</p>
                          {isTeacher && (
                            <Button className="mt-6" onClick={handleRestartGame}>새 게임 시작하기</Button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={winner.id} className="grid md:grid-cols-2 gap-8">
                        <Card className="space-y-6">
                          <h3 className="text-xl font-bold flex items-center gap-2">
                            <Sparkles className="text-yellow-400" /> AI가 생성한 이미지
                          </h3>
                          {winner.aiImageUrl ? (
                            winner.aiImageUrl === 'PROCESSING' ? (
                              <div className="aspect-square bg-gray-50 rounded-2xl flex flex-col items-center justify-center gap-4 text-pastel-blue">
                                <div className="w-12 h-12 border-4 border-pastel-blue border-t-transparent rounded-full animate-spin" />
                                <p className="font-medium">이미지를 그리는 중...</p>
                              </div>
                            ) : winner.aiImageUrl.startsWith('ERROR:') ? (
                              <div className="aspect-square bg-red-50 rounded-2xl flex flex-col items-center justify-center gap-4 text-red-500 p-8 text-center">
                                <AlertCircle className="w-12 h-12" />
                                <p className="font-bold">이미지 생성 실패</p>
                                <p className="text-sm">{winner.aiImageUrl.replace('ERROR: ', '')}</p>
                              </div>
                            ) : (
                              <img src={winner.aiImageUrl} className="w-full aspect-square object-cover rounded-2xl shadow-2xl" referrerPolicy="no-referrer" />
                            )
                          ) : (
                            <div className="aspect-square bg-gray-100 rounded-2xl flex flex-col items-center justify-center gap-4 text-gray-400">
                              <div className="w-12 h-12 border-4 border-pastel-blue border-t-transparent rounded-full animate-spin" />
                              AI 이미지 생성 중...
                            </div>
                          )}
                        </Card>
                        <Card className="space-y-6">
                          <h3 className="text-xl font-bold flex items-center gap-2">
                            <MessageSquare className="text-pastel-blue" /> AI 분석 리포트
                          </h3>
                          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-4">
                            {winner.aiFeedback && !winner.aiFeedback.includes('오류') && !winner.aiFeedback.includes('분석을 시작') ? (
                              <div className="space-y-6">
                                {winner.aiFeedback.split('\n').map((line: string, i: number) => {
                                  if (line.includes('1. 칭찬')) return <div key={i} className="flex gap-3"><span className="text-2xl">👏</span><p className="font-bold text-gray-800">{line.replace('1. 칭찬 한마디:', '').trim()}</p></div>;
                                  if (line.includes('2. 관찰')) return <div key={i} className="flex gap-3"><span className="text-2xl">🔍</span><p className="text-gray-700">{line.replace('2. 관찰 분석:', '').trim()}</p></div>;
                                  if (line.includes('3. 더 나은')) return <div key={i} className="flex gap-3 bg-pastel-blue/5 p-4 rounded-xl"><span className="text-2xl">💡</span><p className="text-pastel-blue font-medium">{line.replace('3. 더 나은 표현 제안:', '').trim()}</p></div>;
                                  return line.trim() ? <p key={i} className="text-gray-600 ml-9">{line}</p> : null;
                                })}
                              </div>
                            ) : (
                              <div className="prose prose-blue max-w-none whitespace-pre-wrap text-gray-700 leading-relaxed">
                                {winner.aiFeedback || 'AI가 학생의 묘사를 분석하고 있습니다...'}
                              </div>
                            )}
                          </div>
                          {winner.aiFeedback?.includes('오류') && isTeacher && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => handleRetryAI(winner)}
                              className="mt-2"
                            >
                              AI 다시 생성하기
                            </Button>
                          )}
                          <div className="p-6 bg-pastel-blue/5 rounded-2xl border border-pastel-blue/10">
                            <p className="font-medium italic">"{winner.text}"</p>
                            <p className="mt-4 text-right font-bold text-pastel-blue">- {winner.studentName} 학생</p>
                          </div>
                          {isTeacher && (
                            <div className="pt-6 border-t border-gray-100">
                              <Button className="w-full py-6 text-xl" onClick={handleRestartGame} disabled={isRestarting}>
                                {isRestarting ? '새 게임 준비 중...' : '새 게임 시작하기 (랜덤 명화)'}
                              </Button>
                            </div>
                          )}
                        </Card>
                      </div>
                    );
                  })()}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Participants & Chat */}
          <div className="space-y-8">
            <Card className="p-6">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-pastel-blue" /> 참여자 ({participants.length})
              </h3>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {participants.map(p => (
                  <div key={p.id} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-xl transition-colors">
                    <div className="w-8 h-8 bg-gradient-to-br from-pastel-blue to-pastel-pink rounded-full" />
                    <span className="font-medium text-gray-700">{p.displayName}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<'landing' | 'teacher' | 'student' | 'game'>(() => {
    const path = window.location.pathname;
    if (path.startsWith('/game/')) return 'game';
    return 'landing';
  });
  const [sessionId, setSessionId] = useState<string | null>(() => {
    const path = window.location.pathname;
    if (path.startsWith('/game/')) return path.split('/')[2];
    return null;
  });

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.startsWith('/game/')) {
        setView('game');
        setSessionId(path.split('/')[2]);
      } else if (path === '/') {
        setView('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectRole = (role: 'teacher' | 'student') => {
    setView(role);
  };

  const handleGoHome = () => {
    window.history.pushState({}, '', '/');
    setView('landing');
  };

  const handleJoinGame = (id: string) => {
    window.history.pushState({}, '', `/game/${id}`);
    setSessionId(id);
    setView('game');
  };

  return (
    <AuthProvider>
      <div className="min-h-screen font-sans text-gray-900">
        <AuthWrapper 
          view={view} 
          sessionId={sessionId} 
          onSelectRole={handleSelectRole} 
          onGoHome={handleGoHome}
          onJoinGame={handleJoinGame}
        />
      </div>
    </AuthProvider>
  );
}

const AuthWrapper = ({ 
  view, 
  sessionId, 
  onSelectRole, 
  onGoHome,
  onJoinGame
}: { 
  view: string; 
  sessionId: string | null;
  onSelectRole: (role: 'teacher' | 'student') => void;
  onGoHome: () => void;
  onJoinGame: (id: string) => void;
}) => {
  const { user, loading } = useAuth();

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  if (view === 'game' && sessionId) {
    return <GameView sessionId={sessionId} onGoHome={onGoHome} onJoinGame={onJoinGame} />;
  }

  if (view === 'teacher') {
    // Teachers MUST log in with Google (non-anonymous)
    if (!user || user.isAnonymous) return <LoginView />;
    return <TeacherDashboard onGoHome={onGoHome} onJoinGame={onJoinGame} />;
  }

  if (view === 'student') {
    // Students don't need initial login, handled inside StudentDashboard
    return <StudentDashboard onGoHome={onGoHome} onJoinGame={onJoinGame} />;
  }

  return <LandingView onSelectRole={onSelectRole} />;
};
