/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  PieChart, 
  Table as TableIcon, 
  LayoutGrid, 
  Camera, 
  Upload, 
  Mic, 
  Share2, 
  FileText, 
  ArrowUpCircle, 
  ArrowDownCircle,
  X,
  CheckCircle2,
  AlertCircle,
  Wifi,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  User,
  Edit2,
  Trash2,
  MoreVertical,
  Sun,
  Moon,
  Sparkles,
  Eraser,
  ImageIcon,
  Calendar,
  RefreshCw,
  Settings,
  LogOut,
  Database,
  Download,
  Mail
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { db, auth } from './firebase';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  getDoc, 
  getDocFromServer,
  Timestamp,
  where,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';
import { 
  onAuthStateChanged, 
  signInWithPopup,
  GoogleAuthProvider,
  setPersistence,
  inMemoryPersistence,
  User as FirebaseUser
} from 'firebase/auth';
import { Transaction, AccountType, UserType, TransactionStatus, UserProfile, Category } from './types';
import { getCategories } from './constants';
import { formatCurrency, formatThaiDate, speak, resizeImage } from './utils';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell
} from 'recharts';
import jsPDF from 'jspdf';
import domtoimage from 'dom-to-image-more';
import ReactMarkdown from 'react-markdown';

// --- Components ---

const ImageModal = ({ src, onClose }: { src: string, onClose: () => void }) => {
  const [zoom, setZoom] = useState(1);
  
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
    >
      <div className="absolute top-4 right-4 flex gap-4">
        <button onClick={() => setZoom(prev => Math.min(prev + 0.5, 3))} className="p-2 bg-white/20 rounded-full text-white"><ZoomIn size={24}/></button>
        <button onClick={() => setZoom(prev => Math.max(prev - 0.5, 0.5))} className="p-2 bg-white/20 rounded-full text-white"><ZoomOut size={24}/></button>
        <button onClick={onClose} className="p-2 bg-white/20 rounded-full text-white"><X size={24}/></button>
      </div>
      <motion.img 
        src={src} 
        style={{ scale: zoom }}
        className="max-w-full max-h-full transition-transform duration-200"
        referrerPolicy="no-referrer"
      />
    </motion.div>
  );
};

function DeleteConfirmModal({ onConfirm, onCancel, title = "ยืนยันการลบ?", description = "คุณต้องการลบรายการนี้ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้" }: { onConfirm: () => void, onCancel: () => void, title?: string, description?: string }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-xs rounded-2xl p-6 shadow-2xl text-center"
      >
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertCircle size={24} />
        </div>
        <h3 className="text-lg font-bold mb-2">{title}</h3>
        <p className="text-sm opacity-70 mb-6">{description}</p>
        <div className="flex gap-3">
          <button 
            onClick={onCancel}
            className="flex-1 py-2 bg-gray-100 rounded-lg font-bold text-sm"
          >
            ยกเลิก
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 py-2 bg-red-600 text-white rounded-lg font-bold text-sm"
          >
            ยืนยัน
          </button>
        </div>
      </motion.div>
    </div>
  );
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  speak('เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูลค่ะ');
  throw new Error(JSON.stringify(errInfo));
}

const Logo = () => (
  <div className="flex items-center gap-3">
    <div className="relative w-10 h-10 flex items-center justify-center">
      <div className="absolute inset-0 bg-gradient-to-br from-purple-600 via-indigo-700 to-purple-900 rounded-lg rotate-45 shadow-lg overflow-hidden">
        <div className="absolute inset-0 bg-white/10 backdrop-blur-[1px]"></div>
      </div>
      <div className="relative z-10 text-white font-black text-[10px] tracking-tighter">ETSA@</div>
    </div>
    <div className="flex flex-col leading-none">
      <span className="text-lg font-black tracking-tighter text-indigo-950">ETSA@</span>
      <span className="text-[8px] font-bold uppercase tracking-widest opacity-60 text-indigo-900">Walk Together</span>
    </div>
  </div>
);

const Footer = () => (
  <footer className="mt-auto py-6 text-center border-t border-black/5">
    <div className="flex flex-col items-center gap-2">
      <p className="text-[10px] font-bold opacity-40 uppercase tracking-[0.2em]">Contact & Feedback</p>
      <a 
        href="mailto:rojkandee@gmail.com" 
        className="text-xs font-bold hover:text-indigo-600 transition-colors flex items-center gap-2"
      >
        <Mail size={14} />
        rojkandee@gmail.com
      </a>
    </div>
  </footer>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<'add' | 'list' | 'report' | 'images' | 'categories' | 'admin'>('list');
  const [viewMode, setViewMode] = useState<'card' | 'table' | 'graph'>('card');
  const [userType, setUserType] = useState<UserType>(UserType.MONK);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showStorageModal, setShowStorageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [userToSuspend, setUserToSuspend] = useState<{ id: string, status: 'active' | 'suspended' } | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [isLightTheme, setIsLightTheme] = useState(() => localStorage.getItem('theme') === 'light');
  const [accentColor, setAccentColor] = useState(() => localStorage.getItem('accentColor') || 'gold');

  const [filterMonth, setFilterMonth] = useState<number | 'all'>(new Date().getMonth() + 1);
  const [filterYear, setFilterYear] = useState<number>(new Date().getFullYear());
  const [aiSearchQuery, setAiSearchQuery] = useState('');
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiFilteredIds, setAiFilteredIds] = useState<string[] | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [annualReportText, setAnnualReportText] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<Record<string, UserProfile>>({});
  const [selectedUserId, setSelectedUserId] = useState<string>('all');

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setAuthError(null);
    try {
      await setPersistence(auth, inMemoryPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Google login failed:", error);
      setAuthError(error.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบด้วย Google');
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isLightTheme) {
      document.body.classList.add('light-theme');
      localStorage.setItem('theme', 'light');
    } else {
      document.body.classList.remove('light-theme');
      localStorage.setItem('theme', 'dark');
    }
  }, [isLightTheme]);

  useEffect(() => {
    document.body.classList.remove('theme-gold', 'theme-blue', 'theme-purple', 'theme-rose', 'theme-emerald', 'theme-orange', 'theme-cream', 'theme-glass');
    document.body.classList.add(`theme-${accentColor}`);
    localStorage.setItem('accentColor', accentColor);
  }, [accentColor]);

  const filteredTransactions = useMemo(() => {
    let result = transactions;

    // Filter by Month/Year
    result = result.filter(t => {
      const d = new Date(t.timestamp);
      const monthMatch = filterMonth === 'all' || (d.getMonth() + 1 === filterMonth);
      const yearMatch = d.getFullYear() === filterYear;
      const userMatch = selectedUserId === 'all' || t.authorUid === selectedUserId;
      return monthMatch && yearMatch && userMatch;
    });

    // Filter by AI search result if exists
    if (aiFilteredIds) {
      result = result.filter(t => aiFilteredIds.includes(t.id!));
    }

    return result;
  }, [transactions, filterMonth, filterYear, aiFilteredIds, selectedUserId]);

  const filteredCustomCategories = useMemo(() => {
    if (userProfile?.role === 'admin' && selectedUserId !== 'all') {
      return customCategories.filter(c => c.authorUid === selectedUserId);
    }
    return customCategories;
  }, [customCategories, selectedUserId, userProfile]);

  const effectiveUserType = useMemo(() => {
    if (userProfile?.role === 'admin' && selectedUserId !== 'all') {
      return allUsers[selectedUserId]?.type || userType;
    }
    return userType;
  }, [userType, selectedUserId, userProfile, allUsers]);

  const expenseByCategory = useMemo(() => {
    return filteredTransactions
      .filter(t => t.type === AccountType.EXPENSE)
      .reduce((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + t.amount;
        return acc;
      }, {} as Record<string, number>);
  }, [filteredTransactions]);

  const expensePieData = useMemo(() => {
    return Object.entries(expenseByCategory)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [expenseByCategory]);

  const incomeByCategory = useMemo(() => {
    return filteredTransactions
      .filter(t => t.type === AccountType.INCOME)
      .reduce((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + t.amount;
        return acc;
      }, {} as Record<string, number>);
  }, [filteredTransactions]);

  const incomePieData = useMemo(() => {
    return Object.entries(incomeByCategory)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [incomeByCategory]);

  const last7DaysData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }).format(d);
      
      const dayTransactions = transactions.filter(t => {
        const txDate = new Date(t.timestamp);
        const userMatch = selectedUserId === 'all' || t.authorUid === selectedUserId;
        return txDate.toDateString() === d.toDateString() && userMatch;
      });

      const income = dayTransactions
        .filter(t => t.type === AccountType.INCOME)
        .reduce((acc, t) => acc + t.amount, 0);
      
      const expense = dayTransactions
        .filter(t => t.type === AccountType.EXPENSE)
        .reduce((acc, t) => acc + t.amount, 0);

      data.push({ name: dateStr, income, expense });
    }
    return data;
  }, [transactions, selectedUserId]);

  const CHART_COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#8dd1e1', '#a4de6c', '#d0ed57'];

  const handleAiSearch = async () => {
    if (!aiSearchQuery.trim()) return;
    setIsAiSearching(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = "gemini-3-flash-preview";
      
      const transactionData = filteredTransactions.map(t => ({
        id: t.id,
        date: formatThaiDate(t.timestamp),
        type: t.type,
        category: t.category,
        description: t.description,
        amount: t.amount
      }));

      const response = await ai.models.generateContent({
        model,
        contents: `จากข้อมูลรายการบัญชีต่อไปนี้: ${JSON.stringify(transactionData)} 
        ช่วยค้นหารายการที่ตรงกับคำค้นหา: "${aiSearchQuery}" 
        ส่งกลับเฉพาะรายการ ID ที่ตรงกันในรูปแบบ JSON array ของ string เท่านั้น ห้ามมีคำอธิบายอื่น`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        }
      });

      const result = JSON.parse(response.text);
      setAiFilteredIds(result);
      speak(`พบรายการที่เกี่ยวข้อง ${result.length} รายการค่ะ`);
    } catch (error) {
      console.error('AI Search Error:', error);
      speak('ขออภัยค่ะ ไม่สามารถประมวลผลการค้นหาด้วย AI ได้ในขณะนี้');
    } finally {
      setIsAiSearching(false);
    }
  };

  const clearAiSearch = () => {
    setAiSearchQuery('');
    setAiFilteredIds(null);
  };

  const generateAnnualReport = async () => {
    if (!user) return;
    setIsGeneratingReport(true);
    setAnnualReportText(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const prompt = `
        คุณเป็นผู้เชี่ยวชาญด้านการเงิน กรุณาสรุปรายงานการเงินประจำปี ${filterYear + 543} ${selectedUserId !== 'all' ? `ของ ${allUsers[selectedUserId]?.name || 'ผู้ใช้'}` : ''} จากข้อมูลธุรกรรมต่อไปนี้:
        ${JSON.stringify(filteredTransactions.map(t => ({
          วันที่: formatThaiDate(t.timestamp),
          ประเภท: t.type,
          หมวดหมู่: t.category,
          จำนวนเงิน: t.amount,
          รายละเอียด: t.description
        })))}
        
        กรุณาสรุปเป็นภาษาไทย โดยมีหัวข้อดังนี้:
        1. ภาพรวมรายรับ-รายจ่ายทั้งปี
        2. หมวดหมู่ที่มีรายจ่ายสูงสุด 3 อันดับแรก
        3. หมวดหมู่ที่มีรายรับสูงสุด
        4. ข้อเสนอแนะทางการเงินสำหรับปีถัดไป
        
        เขียนให้อ่านง่าย เป็นมืออาชีพ และให้กำลังใจ
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      setAnnualReportText(response.text || 'ไม่สามารถสร้างรายงานได้');
      speak('สร้างรายงานสรุปประจำปีเรียบร้อยแล้วค่ะ');
    } catch (error) {
      console.error("Error generating report:", error);
      speak('ขออภัยค่ะ ไม่สามารถสร้างรายงานสรุปประจำปีได้ในขณะนี้');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const monthlyBalanceSheet = useMemo(() => {
    const data = [];
    for (let m = 1; m <= 12; m++) {
      const monthTransactions = transactions.filter(t => {
        const d = new Date(t.timestamp);
        const userMatch = selectedUserId === 'all' || t.authorUid === selectedUserId;
        return d.getMonth() + 1 === m && d.getFullYear() === filterYear && userMatch;
      });

      const income = monthTransactions
        .filter(t => t.type === AccountType.INCOME)
        .reduce((acc, t) => acc + t.amount, 0);
      
      const expense = monthTransactions
        .filter(t => t.type === AccountType.EXPENSE)
        .reduce((acc, t) => acc + t.amount, 0);

      data.push({
        month: m,
        income,
        expense,
        balance: income - expense
      });
    }
    return data.filter(item => item.income > 0 || item.expense > 0);
  }, [transactions, filterYear, selectedUserId]);

  const groupedTransactions = useMemo(() => {
    const yearTransactions = filteredTransactions
      .sort((a, b) => a.timestamp - b.timestamp);

    const result: { monthName: string, monthIndex: number, days: { day: string, fullDate: string, txs: Transaction[] }[] }[] = [];
    
    for (let m = 0; m < 12; m++) {
      const monthTxs = yearTransactions.filter(t => new Date(t.timestamp).getMonth() === m);
      if (monthTxs.length === 0) continue;
      
      const monthName = new Date(0, m).toLocaleString('th-TH', { month: 'long' });
      const daysMap: Record<string, Transaction[]> = {};
      
      monthTxs.forEach(t => {
        const day = new Date(t.timestamp).getDate().toString();
        if (!daysMap[day]) daysMap[day] = [];
        daysMap[day].push(t);
      });
      
      const days = Object.keys(daysMap)
        .sort((a, b) => Number(a) - Number(b))
        .map(day => {
          const firstTx = daysMap[day][0];
          const fullDate = new Intl.DateTimeFormat('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          }).format(new Date(firstTx.timestamp));
          
          return {
            day,
            fullDate,
            txs: daysMap[day]
          };
        });
        
      result.push({ monthName, monthIndex: m, days });
    }
    
    return result;
  }, [filteredTransactions]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Force logout on initial load to ensure user authenticates every time
    auth.signOut().catch(console.error);
    
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
      } else {
        setUser(null);
        setUserProfile(null);
        setIsSuspended(false);
        setTransactions([]);
        setIsLoading(false);
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribeProfile = onSnapshot(userDocRef, async (docSnap) => {
      if (docSnap.exists()) {
        const profile = docSnap.data() as UserProfile;
        
        if (profile.status === 'suspended') {
          setIsSuspended(true);
          setUserProfile(null);
        } else {
          if (user.email === 'rojkandee@gmail.com' && profile.role !== 'admin') {
            profile.role = 'admin';
            await updateDoc(userDocRef, { role: 'admin' });
          }
          setUserProfile(profile);
          setUserType(profile.type);
          setIsSuspended(false);
        }
      } else {
        // Create default profile
        const newProfile: UserProfile = {
          name: user.displayName || 'ผู้ใช้ใหม่',
          type: UserType.MONK,
          email: user.email || '',
          role: user.email === 'rojkandee@gmail.com' ? 'admin' : 'user',
          status: 'active'
        };
        await setDoc(userDocRef, newProfile);
        setUserProfile(newProfile);
        setUserType(UserType.MONK);
        setIsSuspended(false);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Profile listener error:", error);
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      setIsLoading(false);
    });

    return () => unsubscribeProfile();
  }, [user]);

  useEffect(() => {
    if (!user || !userProfile) return;

    let q = query(collection(db, 'transactions'));
    if (userProfile.role !== 'admin') {
      q = query(collection(db, 'transactions'), where('authorUid', '==', user.uid));
    }
    
    const unsubscribeTransactions = onSnapshot(q, (snapshot) => {
      const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      txs.sort((a, b) => b.timestamp - a.timestamp);
      setTransactions(txs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    });

    let qCats = query(collection(db, 'categories'));
    if (userProfile.role !== 'admin') {
      qCats = query(collection(db, 'categories'), where('authorUid', '==', user.uid));
    }
    
    const unsubscribeCategories = onSnapshot(qCats, (snapshot) => {
      const cats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category));
      setCustomCategories(cats);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories');
    });

    let unsubscribeUsers = () => {};
    if (userProfile.role === 'admin') {
      const qUsers = query(collection(db, 'users'));
      unsubscribeUsers = onSnapshot(qUsers, (snapshot) => {
        const usersMap: Record<string, UserProfile> = {};
        snapshot.docs.forEach(doc => {
          usersMap[doc.id] = doc.data() as UserProfile;
        });
        setAllUsers(usersMap);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      });
    }

    return () => {
      unsubscribeTransactions();
      unsubscribeCategories();
      unsubscribeUsers();
    };
  }, [user, userProfile]);

  const handleSaveProfile = async (name: string, type: UserType) => {
    if (!user) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { name, type });
      setUserProfile(prev => prev ? { ...prev, name, type } : null);
      setUserType(type);
      setShowProfileModal(false);
      speak('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้วค่ะ');
    } catch (error) {
      console.error("Error updating profile:", error);
      handleFirestoreError(error, OperationType.UPDATE, 'users');
    }
  };

  const handleAddTransaction = async (data: Partial<Transaction>) => {
    if (!user) return;
    try {
      const txData: any = {
        type: data.type || AccountType.INCOME,
        userType: userType,
        category: data.category || '',
        amount: data.amount || 0,
        status: data.status || TransactionStatus.PENDING,
        authorUid: editingTransaction?.authorUid || user.uid
      };

      if (data.description && data.description.trim()) {
        txData.description = data.description.trim();
      }
      if (data.activityImage) {
        txData.activityImage = data.activityImage;
      }
      if (data.documentImage) {
        txData.documentImage = data.documentImage;
      }

      if (editingTransaction?.id) {
        const docRef = doc(db, 'transactions', editingTransaction.id);
        // If timestamp is provided in data, use it, otherwise keep existing
        if (data.timestamp) {
          txData.timestamp = data.timestamp;
        }
        await updateDoc(docRef, txData);
        speak('แก้ไขข้อมูลเรียบร้อยแล้วค่ะ');
      } else {
        const docNumber = `TX-${Date.now().toString().slice(-6)}`;
        txData.docNumber = docNumber;
        txData.timestamp = data.timestamp || Date.now();
        await addDoc(collection(db, 'transactions'), txData);
        speak('บันทึกข้อมูลลงคลาวด์เรียบร้อยแล้วค่ะ');
      }
      setShowAddModal(false);
      setEditingTransaction(null);
    } catch (error) {
      handleFirestoreError(error, editingTransaction ? OperationType.UPDATE : OperationType.CREATE, 'transactions');
    }
  };

  const handleDeleteTransaction = async () => {
    if (!transactionToDelete) return;
    try {
      await deleteDoc(doc(db, 'transactions', transactionToDelete));
      speak('ลบข้อมูลเรียบร้อยแล้วค่ะ');
      setTransactionToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'transactions');
    }
  };

  const handleCategorySubmit = async (data: Partial<Category>) => {
    if (!user) return;
    try {
      if (editingCategory?.id) {
        const docRef = doc(db, 'categories', editingCategory.id);
        await updateDoc(docRef, {
          ...data,
          authorUid: editingCategory.authorUid || (userProfile?.role === 'admin' && selectedUserId !== 'all' ? selectedUserId : user.uid)
        });
        speak('แก้ไขหมวดหมู่เรียบร้อยแล้วค่ะ');
      } else {
        await addDoc(collection(db, 'categories'), {
          ...data,
          authorUid: userProfile?.role === 'admin' && selectedUserId !== 'all' ? selectedUserId : user.uid
        });
        speak('เพิ่มหมวดหมู่เรียบร้อยแล้วค่ะ');
      }
      setShowCategoryModal(false);
      setEditingCategory(null);
    } catch (error) {
      handleFirestoreError(error, editingCategory ? OperationType.UPDATE : OperationType.CREATE, 'categories');
    }
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      await deleteDoc(doc(db, 'categories', categoryToDelete));
      speak('ลบหมวดหมู่เรียบร้อยแล้วค่ะ');
      setCategoryToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'categories');
    }
  };

  const handleEditClick = (tx: Transaction) => {
    setEditingTransaction(tx);
    setShowAddModal(true);
  };

  const handleUpdateUser = async (userId: string, data: Partial<UserProfile>) => {
    try {
      await updateDoc(doc(db, 'users', userId), data);
      speak('อัปเดตข้อมูลผู้ใช้เรียบร้อยแล้วค่ะ');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await deleteDoc(doc(db, 'users', userId));
      setUserToDelete(null);
      speak('ลบผู้ใช้เรียบร้อยแล้วค่ะ');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
    }
  };

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert('เบราว์เซอร์ของคุณไม่รองรับการสั่งงานด้วยเสียง');
      return;
    }
    
    // @ts-ignore
    const recognition = new webkitSpeechRecognition();
    recognition.lang = 'th-TH';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      // Simple parsing logic could be added here
      alert(`คุณพูดว่า: ${text}`);
      // For a real app, we'd parse "รายรับ บิณฑบาตร 100 บาท"
    };
    recognition.start();
  };

  const exportPDF = async () => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const tableElement = document.getElementById('transaction-table-export');
    
    if (!tableElement) {
      alert('ไม่พบข้อมูลตารางสำหรับส่งออก');
      return;
    }

    try {
      const scale = 2;
      const imgData = await domtoimage.toPng(tableElement, {
        width: tableElement.clientWidth * scale,
        height: tableElement.clientHeight * scale,
        style: {
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: `${tableElement.clientWidth}px`,
          height: `${tableElement.clientHeight}px`
        }
      });
      
      const imgWidth = 190; // A4 width minus margins
      const imgHeight = (tableElement.clientHeight * imgWidth) / tableElement.clientWidth;
      
      doc.text('รายงานสรุปรายรับ-รายจ่าย', 10, 10);
      doc.addImage(imgData, 'PNG', 10, 20, imgWidth, imgHeight);
      
      doc.save('daily-cash-report.pdf');
      speak('ส่งออกไฟล์ PDF เรียบร้อยแล้วค่ะ');
    } catch (e) {
      console.error('Failed to export PDF', e);
      alert('เกิดข้อผิดพลาดในการส่งออก PDF');
    }
  };

  return (
    <div className="min-h-screen flex flex-col w-full max-w-[1600px] mx-auto p-4 md:p-6 no-scrollbar">
      {isSuspended ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-white/50 backdrop-blur-md rounded-3xl border border-red-200">
          <div className="mb-8 scale-125">
            <Logo />
          </div>
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-2xl font-bold mb-2 text-red-900">บัญชีถูกระงับ</h2>
          <p className="text-sm opacity-70 mb-8 max-w-xs mx-auto">บัญชีของคุณถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบเพื่อขอข้อมูลเพิ่มเติม</p>
          <button 
            onClick={() => auth.signOut()}
            className="px-8 py-3 bg-black text-white rounded-xl font-bold hover:scale-105 transition-transform"
          >
            ออกจากระบบ
          </button>
        </div>
      ) : (
        <>
          {/* Header */}
          <header className="flex justify-between items-center mb-6 py-2 border-b border-black/10">
            <div className="flex items-center gap-4">
              <Logo />
              <div className="hidden sm:block border-l border-black/10 pl-4">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold opacity-40 uppercase tracking-widest">myDailycash</h1>
                  <span className="bg-black/10 text-black px-2 py-0.5 rounded text-[8px] font-bold">Rev 2-2569</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] opacity-50 mt-0.5">
                  {isOnline ? <Wifi size={12} className="text-green-900" /> : <WifiOff size={12} className="text-red-900" />}
                  <span>{isOnline ? 'เชื่อมต่อแล้ว' : 'ไม่ได้เชื่อมต่อ'}</span>
                  <span className="mx-1">|</span>
                  <span>{formatThaiDate(Date.now())}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {user && (
                <button 
                  onClick={() => setShowStorageModal(true)}
                  className="p-2 bg-black/10 rounded-full hover:bg-black/20 transition-colors"
                  title="รายงานพื้นที่จัดเก็บ & ใบแจ้งหนี้"
                >
                  <Database size={18} />
                </button>
              )}
              <button 
                onClick={() => {
                  const newTheme = !isLightTheme;
                  setIsLightTheme(newTheme);
                  speak(newTheme ? 'เปลี่ยนเป็นโหมดสว่างแล้วค่ะ' : 'เปลี่ยนเป็นโหมดมืดแล้วค่ะ');
                }} 
                className="p-2 bg-black/10 rounded-full hover:bg-black/20 transition-colors"
                title={isLightTheme ? "โหมดมืด" : "โหมดสว่าง"}
              >
                {isLightTheme ? <Moon size={18} /> : <Sun size={18} /> }
              </button>
              {user && (
                <div className="flex items-center gap-3">
                  {userProfile?.role === 'admin' && (
                    <div className="hidden md:flex flex-col items-end mr-2">
                      <span className="text-[10px] font-bold bg-red-500 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">Admin Mode</span>
                      <span className="text-[9px] opacity-50">Total: {transactions.length} items</span>
                    </div>
                  )}
                  <button 
                    onClick={() => setShowProfileModal(true)}
                    className="flex items-center gap-2 hover:bg-black/5 p-2 rounded-xl transition-colors text-left"
                    title="ตั้งค่าโปรไฟล์"
                  >
                    <div className="hidden sm:block">
                      <div className="text-xs font-bold">{userProfile?.name}</div>
                      <div className="text-[10px] opacity-60">{userProfile?.type}</div>
                    </div>
                    <div className="w-8 h-8 bg-black/10 rounded-full flex items-center justify-center">
                      <User size={16} className="opacity-60" />
                    </div>
                  </button>
                </div>
              )}
            </div>
          </header>

          {isLoading && !user ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-12 h-12 border-4 border-black/20 border-t-black rounded-full animate-spin mb-4"></div>
              <p className="font-bold opacity-70">กำลังเชื่อมต่อระบบ...</p>
            </div>
          ) : !user ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <div className="mb-8 scale-150">
            <Logo />
          </div>
          <h2 className="text-2xl font-bold mb-2">ยินดีต้อนรับสู่ myDailycash 2569</h2>
          <p className="text-sm opacity-60 mb-8 max-w-xs">กรุณาเข้าสู่ระบบเพื่อเริ่มบันทึกรายรับ-รายจ่ายของคุณ</p>
          
          <div className="flex flex-col gap-3 w-full max-w-xs">
            <button 
              onClick={handleGoogleLogin}
              className="flex items-center justify-center gap-3 w-full py-3 bg-white border border-black/10 rounded-xl font-bold hover:bg-black/5 transition-all shadow-sm"
            >
              <img src="https://www.gstatic.com/firebase/anonymous-scan.png" className="w-5 h-5 hidden" />
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              เข้าสู่ระบบด้วย Google
            </button>
          </div>

          {authError && (
            <div className="mt-6 p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs max-w-xs">
              <div className="flex items-center gap-2 mb-1 font-bold">
                <AlertCircle size={14} />
                <span>ข้อผิดพลาด</span>
              </div>
              {authError}
            </div>
          )}

          <div className="mt-12">
            <Footer />
          </div>
        </div>
      ) : (
        <>
          {/* Navigation Folders */}
          <nav className="flex gap-2 mb-6 overflow-x-auto pb-2 no-scrollbar">
            <button 
              onClick={() => setActiveTab('list')}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition-all ${activeTab === 'list' ? 'bg-white/30 border-b-2 border-black' : 'bg-white/10 opacity-60'}`}
            >
              <LayoutGrid size={18} />
              <span className="whitespace-nowrap font-bold">รายการ</span>
            </button>
            <button 
              onClick={() => setActiveTab('images')}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition-all ${activeTab === 'images' ? 'bg-white/30 border-b-2 border-black' : 'bg-white/10 opacity-60'}`}
            >
              <ImageIcon size={18} />
              <span className="whitespace-nowrap font-bold">เอกสารรูปภาพ</span>
            </button>
            <button 
              onClick={() => setActiveTab('report')}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition-all ${activeTab === 'report' ? 'bg-white/30 border-b-2 border-black' : 'bg-white/10 opacity-60'}`}
            >
              <PieChart size={18} />
              <span className="whitespace-nowrap font-bold">รายงานสรุป</span>
            </button>
            <button 
              onClick={() => setActiveTab('categories')}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition-all ${activeTab === 'categories' ? 'bg-white/30 border-b-2 border-black' : 'bg-white/10 opacity-60'}`}
            >
              <Settings size={18} />
              <span className="whitespace-nowrap font-bold">หมวดหมู่</span>
            </button>
            {userProfile?.role === 'admin' && (
              <button 
                onClick={() => setActiveTab('admin')}
                className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition-all ${activeTab === 'admin' ? 'bg-white/30 border-b-2 border-black' : 'bg-white/10 opacity-60'}`}
              >
                <Database size={18} />
                <span className="whitespace-nowrap font-bold">ผู้ดูแลระบบ</span>
              </button>
            )}
          </nav>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto no-scrollbar">
            {activeTab === 'list' && (
              <div className="space-y-4">
                {/* Search & Filter Bar */}
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" size={18} />
                      <input 
                        type="text" 
                        placeholder="ค้นหาด้วย AI (เช่น 'ค่าอาหารเดือนมีนา')..." 
                        className="w-full pl-10 pr-4 py-2 bg-white/20 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-black/20"
                        value={aiSearchQuery}
                        onChange={(e) => setAiSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
                      />
                    </div>
                    <button 
                      onClick={handleAiSearch}
                      disabled={isAiSearching}
                      className="p-2 bg-black text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-50"
                    >
                      {isAiSearching ? <RefreshCw className="animate-spin" size={20} /> : <Sparkles size={20} />}
                    </button>
                    {aiFilteredIds && (
                      <button 
                        onClick={clearAiSearch}
                        className="p-2 bg-red-500 text-white rounded-xl hover:scale-105 transition-transform"
                      >
                        <Eraser size={20} />
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                      <Calendar size={14} className="opacity-50" />
                      <select 
                        value={filterMonth} 
                        onChange={(e) => setFilterMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                        className="bg-transparent text-xs font-bold focus:outline-none"
                      >
                        <option value="all">ทุกเดือน</option>
                        {Array.from({ length: 12 }, (_, i) => (
                          <option key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('th-TH', { month: 'long' })}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                      <select 
                        value={filterYear} 
                        onChange={(e) => setFilterYear(Number(e.target.value))}
                        className="bg-transparent text-xs font-bold focus:outline-none"
                      >
                        {[2024, 2025, 2026].map(y => (
                          <option key={y} value={y}>{y + 543}</option>
                        ))}
                      </select>
                    </div>
                    {userProfile?.role === 'admin' && (
                      <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                        <User size={14} className="opacity-50" />
                        <select 
                          value={selectedUserId} 
                          onChange={(e) => setSelectedUserId(e.target.value)}
                          className="bg-transparent text-xs font-bold focus:outline-none max-w-[120px]"
                        >
                          <option value="all">ทุกคน</option>
                          {Object.entries(allUsers).map(([id, u]) => (
                            <option key={id} value={id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex gap-2">
                    <button onClick={() => setViewMode('card')} className={`p-2 rounded ${viewMode === 'card' ? 'bg-black text-white' : 'bg-white/20'}`}><LayoutGrid size={18}/></button>
                    <button onClick={() => setViewMode('table')} className={`p-2 rounded ${viewMode === 'table' ? 'bg-black text-white' : 'bg-white/20'}`}><TableIcon size={18}/></button>
                  </div>
                  <button 
                    onClick={() => setShowAddModal(true)}
                    className="bg-black text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg hover:scale-105 transition-transform"
                  >
                    <Plus size={20} />
                    <span>เพิ่มรายการ</span>
                  </button>
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="text-center py-20 opacity-40">
                    <p>ไม่พบรายการที่ค้นหา</p>
                  </div>
                ) : viewMode === 'card' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredTransactions.map(tx => (
                      <TransactionCard 
                        key={tx.id} 
                        transaction={tx} 
                        onImageClick={setSelectedImage} 
                        onEdit={handleEditClick}
                        onDelete={(id) => setTransactionToDelete(id)}
                        authorName={userProfile?.role === 'admin' ? allUsers[tx.authorUid]?.name : undefined}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="glass-card overflow-hidden overflow-x-auto">
                    <table className="w-full text-left text-sm min-w-[600px]">
                      <thead className="bg-black/10">
                        <tr>
                          <th className="py-1 px-3">วันที่</th>
                          <th className="py-1 px-3">เลขที่</th>
                          <th className="py-1 px-3">หมวดหมู่/รายละเอียด</th>
                          {userProfile?.role === 'admin' && <th className="py-1 px-3">ผู้บันทึก</th>}
                          <th className="py-1 px-3 text-right">จำนวนเงิน</th>
                          <th className="py-1 px-3">สถานะ</th>
                          <th className="py-1 px-3 text-center">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTransactions.map(tx => (
                          <tr key={tx.id} className="border-t border-black/5 hover:bg-black/5 transition-colors">
                            <td className="py-1 px-3 whitespace-nowrap">{formatThaiDate(tx.timestamp)}</td>
                            <td className="py-1 px-3 text-[10px] opacity-60 font-mono">{tx.docNumber}</td>
                            <td className="py-1 px-3">
                              <div className="font-bold">{tx.category}</div>
                              <div className="text-[10px] opacity-60 line-clamp-1">{tx.description}</div>
                            </td>
                            {userProfile?.role === 'admin' && (
                              <td className="py-1 px-3 text-[10px] font-bold opacity-60">
                                {allUsers[tx.authorUid]?.name || 'Unknown'}
                              </td>
                            )}
                            <td className={`py-1 px-3 text-right font-bold ${tx.type === AccountType.INCOME ? 'text-green-900' : 'text-red-900'}`}>
                              {tx.type === AccountType.INCOME ? '+' : '-'}{formatCurrency(tx.amount)}
                            </td>
                            <td className="py-1 px-3">
                              <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                                tx.status === TransactionStatus.COMPLETED ? 'text-green-600 font-bold' : 
                                tx.status === TransactionStatus.PENDING ? 'text-red-600 animate-pulse font-bold' : 
                                'bg-red-100 text-red-800'
                              }`}>
                                {tx.status}
                              </span>
                            </td>
                            <td className="py-1 px-3">
                              <div className="flex justify-center gap-2">
                                <button 
                                  onClick={async () => {
                                    const text = `รายการ: ${tx.category}\nจำนวนเงิน: ${formatCurrency(tx.amount)} บาท\nวันที่: ${formatThaiDate(tx.timestamp)}\nสถานะ: ${tx.status}`;
                                    if (navigator.share) {
                                      try {
                                        await navigator.share({ title: 'รายละเอียดรายการ', text });
                                      } catch (e) { console.error(e); }
                                    } else {
                                      navigator.clipboard.writeText(text);
                                    }
                                  }}
                                  className="p-1.5 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors"
                                  title="แชร์"
                                >
                                  <Share2 size={14} />
                                </button>
                                <button 
                                  onClick={() => handleEditClick(tx)}
                                  className="p-1.5 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors"
                                  title="แก้ไข"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button 
                                  onClick={() => setTransactionToDelete(tx.id!)}
                                  className="p-1.5 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
                                  title="ลบ"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'images' && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">คลังเอกสารรูปภาพ</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Income Images */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-green-900">
                      <ArrowUpCircle size={20} />
                      <h3 className="font-bold">รูปภาพรายรับ</h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {filteredTransactions.filter(t => t.type === AccountType.INCOME && (t.activityImage || t.documentImage)).map(tx => (
                        <div key={tx.id} className="glass-card overflow-hidden group relative hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                          <img 
                            src={tx.documentImage || tx.activityImage} 
                            className="w-full h-32 object-cover cursor-pointer hover:scale-110 transition-transform"
                            onClick={() => setSelectedImage(tx.documentImage || tx.activityImage || null)}
                          />
                          <div className="p-2 text-[10px]">
                            <div className="font-bold truncate">{tx.description}</div>
                            <div className="opacity-60">{formatCurrency(tx.amount)}</div>
                          </div>
                          <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleEditClick(tx)} className="p-1 bg-white/80 rounded shadow"><Edit2 size={12}/></button>
                            <button onClick={() => setTransactionToDelete(tx.id!)} className="p-1 bg-red-500/80 text-white rounded shadow"><Trash2 size={12}/></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Expense Images */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-red-900">
                      <ArrowDownCircle size={20} />
                      <h3 className="font-bold">รูปภาพรายจ่าย</h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {filteredTransactions.filter(t => t.type === AccountType.EXPENSE && (t.activityImage || t.documentImage)).map(tx => (
                        <div key={tx.id} className="glass-card overflow-hidden group relative hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                          <img 
                            src={tx.documentImage || tx.activityImage} 
                            className="w-full h-32 object-cover cursor-pointer hover:scale-110 transition-transform"
                            onClick={() => setSelectedImage(tx.documentImage || tx.activityImage || null)}
                          />
                          <div className="p-2 text-[10px]">
                            <div className="font-bold truncate">{tx.description}</div>
                            <div className="opacity-60">{formatCurrency(tx.amount)}</div>
                          </div>
                          <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleEditClick(tx)} className="p-1 bg-white/80 rounded shadow"><Edit2 size={12}/></button>
                            <button onClick={() => setTransactionToDelete(tx.id!)} className="p-1 bg-red-500/80 text-white rounded shadow"><Trash2 size={12}/></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'report' && (
              <div className="space-y-6">
                 {/* Search & Filter Bar for Report */}
                 <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" size={18} />
                      <input 
                        type="text" 
                        placeholder="ค้นหาด้วย AI (เช่น 'ค่าอาหารเดือนมีนา')..." 
                        className="w-full pl-10 pr-4 py-2 bg-white/20 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-black/20"
                        value={aiSearchQuery}
                        onChange={(e) => setAiSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
                      />
                    </div>
                    <button 
                      onClick={handleAiSearch}
                      disabled={isAiSearching}
                      className="p-2 bg-black text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-50"
                    >
                      {isAiSearching ? <RefreshCw className="animate-spin" size={20} /> : <Sparkles size={20} />}
                    </button>
                    {aiFilteredIds && (
                      <button 
                        onClick={clearAiSearch}
                        className="p-2 bg-red-500 text-white rounded-xl hover:scale-105 transition-transform"
                      >
                        <Eraser size={20} />
                      </button>
                    )}
                  </div>

                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                      <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                        <Calendar size={14} className="opacity-50" />
                        <select 
                          value={filterMonth} 
                          onChange={(e) => setFilterMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                          className="bg-transparent text-xs font-bold focus:outline-none"
                        >
                          <option value="all">ทุกเดือน</option>
                          {Array.from({ length: 12 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('th-TH', { month: 'long' })}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                        <select 
                          value={filterYear} 
                          onChange={(e) => setFilterYear(Number(e.target.value))}
                          className="bg-transparent text-xs font-bold focus:outline-none"
                        >
                          {[2024, 2025, 2026].map(y => (
                            <option key={y} value={y}>{y + 543}</option>
                          ))}
                        </select>
                      </div>
                      {userProfile?.role === 'admin' && (
                        <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                          <User size={14} className="opacity-50" />
                          <select 
                            value={selectedUserId} 
                            onChange={(e) => setSelectedUserId(e.target.value)}
                            className="bg-transparent text-xs font-bold focus:outline-none max-w-[120px]"
                          >
                            <option value="all">ทุกคน</option>
                            {Object.entries(allUsers).map(([id, u]) => (
                              <option key={id} value={id}>{u.name}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex gap-2">
                      <button 
                        onClick={generateAnnualReport} 
                        disabled={isGeneratingReport}
                        className="bg-black text-white px-3 py-1.5 rounded-full flex items-center gap-2 text-sm shadow-lg hover:scale-105 transition-transform disabled:opacity-50"
                      >
                        {isGeneratingReport ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
                        สรุปด้วย AI
                      </button>
                      <button onClick={exportPDF} className="bg-white/30 px-3 py-1.5 rounded-full flex items-center gap-2 text-sm border border-black/10">
                        <FileText size={16} /> PDF A4
                      </button>
                      <button className="bg-white/30 px-3 py-1.5 rounded-full flex items-center gap-2 text-sm border border-black/10">
                        <Share2 size={16} /> Share
                      </button>
                    </div>
                  </div>
                </div>

                 {/* AI Annual Report Section */}
                 {annualReportText && (
                   <motion.div 
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     className="glass-card p-6 bg-gradient-to-br from-white/60 to-white/30 border-2 border-yellow-400/30 relative overflow-hidden"
                   >
                     <div className="absolute top-0 right-0 p-4 opacity-10">
                       <Sparkles size={64} />
                     </div>
                     <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-yellow-800">
                       <Sparkles size={20} />
                       รายงานสรุปการเงินประจำปี {filterYear + 543} (วิเคราะห์โดย AI)
                     </h3>
                     <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-black/80">
                       <ReactMarkdown>{annualReportText}</ReactMarkdown>
                     </div>
                   </motion.div>
                 )}

                 {/* Monthly Balance Sheet */}
                 <div className="glass-card p-6">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <TableIcon size={20} />
                    บัญชีงบดุลรายเดือน ปี {filterYear + 543}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-black/10">
                          <th className="text-left py-1">เดือน</th>
                          <th className="text-right py-1 text-green-900">รายรับ</th>
                          <th className="text-right py-1 text-red-900">รายจ่าย</th>
                          <th className="text-right py-1 font-bold">คงเหลือ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyBalanceSheet.map(item => (
                          <tr key={item.month} className="border-b border-black/5 hover:bg-black/5 transition-colors">
                            <td className="py-1 font-medium">
                              {new Date(0, item.month - 1).toLocaleString('th-TH', { month: 'long' })}
                            </td>
                            <td className="py-1 text-right text-green-700">{formatCurrency(item.income)}</td>
                            <td className="py-1 text-right text-red-700">{formatCurrency(item.expense)}</td>
                            <td className={`py-1 text-right font-bold ${item.balance >= 0 ? 'text-blue-900' : 'text-red-900'}`}>
                              {formatCurrency(item.balance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-black/5 font-bold">
                          <td className="py-1 px-2">รวมทั้งปี</td>
                          <td className="py-1 text-right text-green-900">
                            {formatCurrency(monthlyBalanceSheet.reduce((acc, i) => acc + i.income, 0))}
                          </td>
                          <td className="py-1 text-right text-red-900">
                            {formatCurrency(monthlyBalanceSheet.reduce((acc, i) => acc + i.expense, 0))}
                          </td>
                          <td className="py-1 text-right">
                            {formatCurrency(monthlyBalanceSheet.reduce((acc, i) => acc + i.balance, 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                 {/* Balance Summary Section */}
                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="glass-card p-4 text-center">
                      <div className="text-[10px] uppercase opacity-50 font-bold mb-1">รายรับรวม</div>
                      <div className="text-xl font-bold text-green-900">
                        {formatCurrency(filteredTransactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0))}
                      </div>
                    </div>
                    <div className="glass-card p-4 text-center">
                      <div className="text-[10px] uppercase opacity-50 font-bold mb-1">รายจ่ายรวม</div>
                      <div className="text-xl font-bold text-red-900">
                        {formatCurrency(filteredTransactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0))}
                      </div>
                    </div>
                    <div className="glass-card p-4 text-center bg-black/5">
                      <div className="text-[10px] uppercase opacity-50 font-bold mb-1">ยอดคงเหลือ (งบดุล)</div>
                      <div className="text-xl font-bold">
                        {formatCurrency(
                          filteredTransactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0) -
                          filteredTransactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0)
                        )}
                      </div>
                    </div>
                 </div>
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass-card p-4 h-64">
                      <h3 className="text-sm font-bold mb-4">สัดส่วนรายรับ-รายจ่าย</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <RePieChart>
                          <Pie
                            data={[
                              { name: 'รายรับ', value: filteredTransactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0) || 0 },
                              { name: 'รายจ่าย', value: filteredTransactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0) || 0 }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                          >
                            <Cell fill="#065f46" />
                            <Cell fill="#991b1b" />
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </RePieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="glass-card p-4 h-64">
                      <h3 className="text-sm font-bold mb-4">แนวโน้ม 7 วันล่าสุด</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={last7DaysData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={10} />
                          <YAxis fontSize={10} />
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                          <Legend />
                          <Bar dataKey="income" name="รายรับ" fill="#065f46" label={{ position: 'top', fontSize: 8 }} />
                          <Bar dataKey="expense" name="รายจ่าย" fill="#991b1b" label={{ position: 'top', fontSize: 8 }} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass-card p-4 h-80">
                      <h3 className="text-sm font-bold mb-4">รายรับแยกตามหมวดหมู่</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <RePieChart>
                          <Pie
                            data={incomePieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          >
                            {incomePieData.map((entry, index) => (
                              <Cell key={`cell-income-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                          <Legend />
                        </RePieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="glass-card p-4 overflow-auto max-h-80">
                      <h3 className="text-sm font-bold mb-4">ตารางรายรับตามหมวดหมู่</h3>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-black/10">
                            <th className="text-left py-2">หมวดหมู่</th>
                            <th className="text-right py-2">จำนวนเงิน</th>
                            <th className="text-right py-2">สัดส่วน</th>
                          </tr>
                        </thead>
                        <tbody>
                          {incomePieData.length > 0 ? (
                            incomePieData.map((item, index) => {
                              const totalIncome = filteredTransactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0);
                              const percentage = totalIncome > 0 ? (item.value / totalIncome) * 100 : 0;
                              return (
                                <tr key={item.name} className="border-b border-black/5 hover:bg-black/5 transition-colors">
                                  <td className="py-2 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}></div>
                                    {item.name}
                                  </td>
                                  <td className="py-2 text-right font-bold">{formatCurrency(item.value)}</td>
                                  <td className="py-2 text-right opacity-60">{percentage.toFixed(1)}%</td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={3} className="py-8 text-center opacity-50">ไม่มีข้อมูลรายรับ</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass-card p-4 h-80">
                      <h3 className="text-sm font-bold mb-4">รายจ่ายแยกตามหมวดหมู่</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <RePieChart>
                          <Pie
                            data={expensePieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          >
                            {expensePieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                          <Legend />
                        </RePieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="glass-card p-4 overflow-auto max-h-80">
                      <h3 className="text-sm font-bold mb-4">ตารางรายจ่ายตามหมวดหมู่</h3>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-black/10">
                            <th className="text-left py-2">หมวดหมู่</th>
                            <th className="text-right py-2">จำนวนเงิน</th>
                            <th className="text-right py-2">สัดส่วน</th>
                          </tr>
                        </thead>
                        <tbody>
                          {expensePieData.length > 0 ? (
                            expensePieData.map((item, index) => {
                              const totalExpense = filteredTransactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0);
                              const percentage = totalExpense > 0 ? (item.value / totalExpense) * 100 : 0;
                              return (
                                <tr key={item.name} className="border-b border-black/5 hover:bg-black/5 transition-colors">
                                  <td className="py-2 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}></div>
                                    {item.name}
                                  </td>
                                  <td className="py-2 text-right font-bold">{formatCurrency(item.value)}</td>
                                  <td className="py-2 text-right opacity-60">{percentage.toFixed(1)}%</td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={3} className="py-8 text-center opacity-50">ไม่มีข้อมูลรายจ่าย</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                 </div>

                 {/* Grouped Transactions Report */}
                 <div className="glass-card p-6">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <TableIcon size={20} />
                    รายงานสรุปรายการทำบัญชี {selectedUserId !== 'all' ? `ของ ${allUsers[selectedUserId]?.name || 'ผู้ใช้'}` : ''} {filterMonth !== 'all' ? `เดือน ${new Date(0, filterMonth - 1).toLocaleString('th-TH', { month: 'long' })}` : ''} ปี {filterYear + 543}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-black/10 bg-black/5">
                          <th className="text-left py-2 px-4">เวลา</th>
                          <th className="text-left py-2 px-2">เลขที่</th>
                          <th className="text-left py-2 px-2">หมวดหมู่/รายละเอียด</th>
                          <th className="text-right py-2 px-2 text-green-900">รายรับ</th>
                          <th className="text-right py-2 px-2 text-red-900">รายจ่าย</th>
                          <th className="text-left py-2 px-2">สถานะ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedTransactions.map(({ monthName, days }) => (
                          <React.Fragment key={monthName}>
                            {/* Month Header */}
                            <tr className="bg-black/10">
                              <td colSpan={6} className="py-2 px-4 font-bold text-base">เดือน {monthName}</td>
                            </tr>
                            {days.map(({ day, fullDate, txs }) => (
                              <React.Fragment key={`${monthName}-${day}`}>
                                {/* Day Header */}
                                <tr className="bg-black/5">
                                  <td colSpan={6} className="py-1 px-6 font-bold text-sm">{fullDate}</td>
                                </tr>
                                {/* Transactions */}
                                {txs.map(tx => (
                                  <tr key={tx.id} className="border-b border-black/5 hover:bg-black/5 transition-colors">
                                    <td className="py-1 px-8 whitespace-nowrap">
                                      {new Date(tx.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.
                                    </td>
                                    <td className="py-1 px-2 text-[10px] opacity-60 font-mono">{tx.docNumber}</td>
                                    <td className="py-1 px-2">
                                      <div className="font-bold flex items-center gap-1">
                                        {tx.category}
                                        {(tx.documentImage || tx.activityImage) && (
                                          <button 
                                            onClick={() => {
                                              setSelectedImage(tx.documentImage || tx.activityImage || null);
                                            }}
                                            className="text-blue-600 hover:text-blue-800 transition-colors"
                                            title="ดูรูปภาพ"
                                          >
                                            <ImageIcon size={14} />
                                          </button>
                                        )}
                                      </div>
                                      <div className="text-[10px] opacity-60 line-clamp-1">{tx.description}</div>
                                    </td>
                                    <td className="py-1 px-2 text-right text-green-700">
                                      {tx.type === AccountType.INCOME ? formatCurrency(tx.amount) : '-'}
                                    </td>
                                    <td className="py-1 px-2 text-right text-red-700">
                                      {tx.type === AccountType.EXPENSE ? formatCurrency(tx.amount) : '-'}
                                    </td>
                                    <td className="py-1 px-2">
                                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                                        tx.status === TransactionStatus.COMPLETED ? 'text-green-600 font-bold' : 
                                        tx.status === TransactionStatus.PENDING ? 'text-red-600 animate-pulse font-bold' : 
                                        'bg-red-100 text-red-800'
                                      }`}>
                                        {tx.status}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </React.Fragment>
                            ))}
                          </React.Fragment>
                        ))}
                        {groupedTransactions.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center opacity-50">ไม่มีรายการในปีนี้</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'categories' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center flex-wrap gap-4">
                  <h2 className="text-xl font-bold">จัดการหมวดหมู่กำหนดเอง</h2>
                  <div className="flex items-center gap-2">
                    {userProfile?.role === 'admin' && (
                      <div className="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full border border-black/10">
                        <User size={14} className="opacity-50" />
                        <select 
                          value={selectedUserId} 
                          onChange={(e) => setSelectedUserId(e.target.value)}
                          className="bg-transparent text-xs font-bold focus:outline-none max-w-[120px]"
                        >
                          <option value="all">ทุกคน</option>
                          {Object.entries(allUsers).map(([id, u]) => (
                            <option key={id} value={id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <button 
                      onClick={() => setShowCategoryModal(true)}
                      className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-xl font-bold shadow-lg hover:scale-105 transition-transform"
                    >
                      <Plus size={18} />
                      <span>เพิ่มหมวดหมู่</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="glass-card p-4">
                    <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-green-900">
                      <ArrowUpCircle size={16} />
                      หมวดหมู่รายรับ
                    </h3>
                    <div className="space-y-2">
                      {filteredCustomCategories.filter(c => c.type === AccountType.INCOME).length > 0 ? (
                        filteredCustomCategories.filter(c => c.type === AccountType.INCOME).map(cat => (
                          <div key={cat.id} className="flex justify-between items-center p-2 bg-white/40 rounded-lg border border-black/5 group">
                            <span className="text-sm font-medium">{cat.name}</span>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => { setEditingCategory(cat); setShowCategoryModal(true); }} className="p-1.5 hover:bg-black/5 rounded"><Edit2 size={12}/></button>
                              <button onClick={() => setCategoryToDelete(cat.id!)} className="p-1.5 hover:bg-black/5 rounded text-red-600"><Trash2 size={12}/></button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs opacity-50 text-center py-4 italic">ยังไม่มีหมวดหมู่รายรับกำหนดเอง</p>
                      )}
                    </div>
                  </div>

                  <div className="glass-card p-4">
                    <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-red-900">
                      <ArrowDownCircle size={16} />
                      หมวดหมู่รายจ่าย
                    </h3>
                    <div className="space-y-2">
                      {filteredCustomCategories.filter(c => c.type === AccountType.EXPENSE).length > 0 ? (
                        filteredCustomCategories.filter(c => c.type === AccountType.EXPENSE).map(cat => (
                          <div key={cat.id} className="flex justify-between items-center p-2 bg-white/40 rounded-lg border border-black/5 group">
                            <span className="text-sm font-medium">{cat.name}</span>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => { setEditingCategory(cat); setShowCategoryModal(true); }} className="p-1.5 hover:bg-black/5 rounded"><Edit2 size={12}/></button>
                              <button onClick={() => setCategoryToDelete(cat.id!)} className="p-1.5 hover:bg-black/5 rounded text-red-600"><Trash2 size={12}/></button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs opacity-50 text-center py-4 italic">ยังไม่มีหมวดหมู่รายจ่ายกำหนดเอง</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="glass-card p-4 opacity-70">
                  <h3 className="text-xs font-bold mb-2 uppercase tracking-wider">หมวดหมู่เริ่มต้น (ไม่สามารถแก้ไขได้)</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-bold opacity-50 mb-1">รายรับ</p>
                      <div className="flex flex-wrap gap-1">
                        {getCategories(effectiveUserType, AccountType.INCOME).map(c => (
                          <span key={c} className="text-[10px] px-2 py-0.5 bg-black/5 rounded-full">{c}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold opacity-50 mb-1">รายจ่าย</p>
                      <div className="flex flex-wrap gap-1">
                        {getCategories(effectiveUserType, AccountType.EXPENSE).map(c => (
                          <span key={c} className="text-[10px] px-2 py-0.5 bg-black/5 rounded-full">{c}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'admin' && userProfile?.role === 'admin' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs font-bold opacity-50 uppercase mb-1">ผู้ใช้งานทั้งหมด</p>
                    <p className="text-3xl font-bold">{Object.keys(allUsers).length}</p>
                  </div>
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs font-bold opacity-50 uppercase mb-1 text-green-900">รายรับรวม</p>
                    <p className="text-xl font-bold text-green-900">
                      {formatCurrency(transactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0))}
                    </p>
                  </div>
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs font-bold opacity-50 uppercase mb-1 text-red-900">รายจ่ายรวม</p>
                    <p className="text-xl font-bold text-red-900">
                      {formatCurrency(transactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0))}
                    </p>
                  </div>
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs font-bold opacity-50 uppercase mb-1">ยอดเงินหมุนเวียน</p>
                    <p className="text-xl font-bold">
                      {formatCurrency(transactions.reduce((acc, t) => acc + t.amount, 0))}
                    </p>
                  </div>
                </div>

                <div className="glass-card overflow-hidden">
                  <div className="p-4 border-b border-black/10 bg-black/5 flex justify-between items-center">
                    <h3 className="font-bold flex items-center gap-2">
                      <User size={18} />
                      จัดการผู้ใช้งาน
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-black/5 text-[10px] uppercase font-bold opacity-60">
                        <tr>
                          <th className="px-4 py-2">ชื่อผู้ใช้ / อีเมล</th>
                          <th className="px-4 py-2">ประเภท</th>
                          <th className="px-4 py-2">บทบาท</th>
                          <th className="px-4 py-2">สถานะ</th>
                          <th className="px-4 py-2 text-right">การจัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/5">
                        {Object.entries(allUsers).map(([id, u]) => (
                          <tr key={id} className={`hover:bg-black/5 transition-colors ${u.status === 'suspended' ? 'opacity-50' : ''}`}>
                            <td className="px-4 py-3">
                              <div className="font-bold flex items-center gap-2">
                                {u.name}
                                {u.status === 'suspended' && <span className="text-[8px] bg-red-100 text-red-600 px-1 rounded uppercase">Suspended</span>}
                              </div>
                              <div className="text-[10px] opacity-50">{u.email}</div>
                            </td>
                            <td className="px-4 py-3">
                              <select 
                                value={u.type}
                                onChange={(e) => handleUpdateUser(id, { type: e.target.value as UserType })}
                                className="bg-transparent border border-black/10 rounded px-1 py-0.5 text-xs focus:outline-none"
                              >
                                <option value={UserType.MONK}>{UserType.MONK}</option>
                                <option value={UserType.GENERAL}>{UserType.GENERAL}</option>
                              </select>
                            </td>
                            <td className="px-4 py-3">
                              <select 
                                value={u.role}
                                onChange={(e) => handleUpdateUser(id, { role: e.target.value as 'admin' | 'user' })}
                                className="bg-transparent border border-black/10 rounded px-1 py-0.5 text-xs focus:outline-none"
                                disabled={u.email === user?.email} // Prevent self-demotion
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="px-4 py-3">
                              <select 
                                value={u.status || 'active'}
                                onChange={(e) => setUserToSuspend({ id, status: e.target.value as 'active' | 'suspended' })}
                                disabled={u.email === user?.email}
                                className={`text-[10px] font-bold px-2 py-1 rounded-lg border bg-transparent focus:outline-none ${u.status === 'suspended' ? 'text-red-700 border-red-200' : 'text-green-700 border-green-200'}`}
                              >
                                <option value="active">เปิดให้ใช้งานอยู่</option>
                                <option value="suspended">อยู่ระหว่างระงับการใช้งาน</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button 
                                onClick={() => setUserToDelete(id)}
                                disabled={u.email === user?.email}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-30"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </main>

          <Footer />

          {/* Voice Button Floating */}
          <button 
            onClick={startListening}
            className={`fixed bottom-6 right-6 p-4 rounded-full shadow-2xl transition-all ${isListening ? 'bg-red-500 animate-pulse' : 'bg-black'} text-white`}
          >
            <Mic size={24} />
          </button>
        </>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showAddModal && (
          <AddTransactionModal 
            onClose={() => {
              setShowAddModal(false);
              setEditingTransaction(null);
            }} 
            onSubmit={handleAddTransaction} 
            userType={userType}
            initialData={editingTransaction || undefined}
            customCategories={customCategories}
          />
        )}
        {selectedImage && (
          <ImageModal src={selectedImage} onClose={() => setSelectedImage(null)} />
        )}
        {transactionToDelete && (
          <DeleteConfirmModal 
            onConfirm={handleDeleteTransaction}
            onCancel={() => setTransactionToDelete(null)}
          />
        )}
        {userToDelete && (
          <DeleteConfirmModal 
            onConfirm={() => handleDeleteUser(userToDelete)}
            onCancel={() => setUserToDelete(null)}
            title="ยืนยันการลบผู้ใช้?"
            description="คุณต้องการลบผู้ใช้คนนี้ใช่หรือไม่? ข้อมูลธุรกรรมของผู้ใช้จะไม่ถูกลบโดยอัตโนมัติ"
          />
        )}
        {userToSuspend && (
          <DeleteConfirmModal 
            onConfirm={() => {
              handleUpdateUser(userToSuspend.id, { status: userToSuspend.status });
              setUserToSuspend(null);
            }}
            onCancel={() => setUserToSuspend(null)}
            title={userToSuspend.status === 'active' ? "ยืนยันการเปิดใช้งาน?" : "ยืนยันการระงับการใช้งาน?"}
            description={userToSuspend.status === 'active' ? "คุณต้องการเปิดใช้งานบัญชีนี้อีกครั้งใช่หรือไม่?" : "คุณต้องการระงับการใช้งานบัญชีนี้ชั่วคราวใช่หรือไม่? ผู้ใช้จะไม่สามารถเข้าถึงระบบได้จนกว่าจะถูกเปิดใช้งานอีกครั้ง"}
          />
        )}
        {categoryToDelete && (
          <DeleteConfirmModal 
            onConfirm={handleDeleteCategory}
            onCancel={() => setCategoryToDelete(null)}
            title="ยืนยันการลบหมวดหมู่?"
            description="คุณต้องการลบหมวดหมู่นี้ใช่หรือไม่? รายการที่ใช้หมวดหมู่นี้จะไม่ถูกลบ"
          />
        )}
        {showCategoryModal && (
          <CategoryManagementModal 
            onClose={() => {
              setShowCategoryModal(false);
              setEditingCategory(null);
            }} 
            onSubmit={handleCategorySubmit} 
            userType={userType}
            initialData={editingCategory || undefined}
          />
        )}
      </AnimatePresence>

      {/* Hidden Table for PDF Export */}
      <div className="fixed -left-[9999px] top-0">
        <div id="transaction-table-export" className="bg-white p-8 w-[800px]">
          <h1 className="text-2xl font-bold mb-4 text-center">รายงานสรุปรายรับ-รายจ่าย</h1>
          <p className="text-sm mb-6 text-center opacity-70">ข้อมูล ณ วันที่ {formatThaiDate(Date.now())}</p>
          
          <table className="w-full border-collapse border border-black/20">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black/20 py-1 px-2 text-left text-sm">เลขที่</th>
                <th className="border border-black/20 py-1 px-2 text-left text-sm">วันที่</th>
                <th className="border border-black/20 py-1 px-2 text-left text-sm">ประเภท</th>
                <th className="border border-black/20 py-1 px-2 text-left text-sm">หมวดหมู่</th>
                <th className="border border-black/20 py-1 px-2 text-right text-sm">จำนวนเงิน</th>
                <th className="border border-black/20 py-1 px-2 text-left text-sm">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.map(tx => (
                <tr key={tx.id}>
                  <td className="border border-black/20 py-1 px-2 text-xs">{tx.docNumber}</td>
                  <td className="border border-black/20 py-1 px-2 text-xs">{formatThaiDate(tx.timestamp)}</td>
                  <td className="border border-black/20 py-1 px-2 text-xs">{tx.type}</td>
                  <td className="border border-black/20 py-1 px-2 text-xs">{tx.category}</td>
                  <td className="border border-black/20 py-1 px-2 text-xs text-right font-bold">{formatCurrency(tx.amount)}</td>
                  <td className={`border border-black/20 py-1 px-2 text-xs ${
                    tx.status === TransactionStatus.COMPLETED ? 'text-green-600 font-bold' : 
                    tx.status === TransactionStatus.PENDING ? 'text-red-600 animate-pulse' : 
                    ''
                  }`}>{tx.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div className="mt-8 grid grid-cols-2 gap-8">
            <div className="p-4 bg-green-50 rounded-lg">
              <p className="text-sm font-bold text-green-900">รวมรายรับ</p>
              <p className="text-xl font-bold text-green-900">
                {formatCurrency(filteredTransactions.filter(t => t.type === AccountType.INCOME).reduce((acc, t) => acc + t.amount, 0))}
              </p>
            </div>
            <div className="p-4 bg-red-50 rounded-lg">
              <p className="text-sm font-bold text-red-900">รวมรายจ่าย</p>
              <p className="text-xl font-bold text-red-900">
                {formatCurrency(filteredTransactions.filter(t => t.type === AccountType.EXPENSE).reduce((acc, t) => acc + t.amount, 0))}
              </p>
            </div>
          </div>
        </div>
      </div>
      {showProfileModal && (
        <ProfileModal 
          userProfile={userProfile}
          accentColor={accentColor}
          onAccentColorChange={setAccentColor}
          onClose={() => setShowProfileModal(false)}
          onSave={handleSaveProfile}
          onSignOut={async () => {
            try {
              await auth.signOut();
              setUser(null);
              setUserProfile(null);
              setTransactions([]);
              setCustomCategories([]);
              setShowProfileModal(false);
              speak('ออกจากระบบเรียบร้อยแล้วค่ะ');
            } catch (error) {
              console.error("Error signing out:", error);
            }
          }}
        />
      )}

      {showStorageModal && userProfile && (
        <StorageInvoiceModal 
          transactions={transactions}
          userProfile={userProfile}
          onClose={() => setShowStorageModal(false)}
        />
      )}

      {/* Footer / Developer Notes Area */}
      {user && (
        <footer className="mt-auto py-4 text-center text-xs opacity-50 font-medium">
          <p>@Copyright ,System designed & organized by Apiratano, developed by Google AI studio in 2026, non profitable</p>
        </footer>
      )}
    </>
  )}
</div>
);
}

function TransactionCard({ transaction, onImageClick, onEdit, onDelete, authorName }: { 
  transaction: Transaction, 
  onImageClick: (src: string) => void,
  onEdit: (tx: Transaction) => void,
  onDelete: (id: string) => void,
  authorName?: string
}) {
  const handleShare = async () => {
    const text = `รายการ: ${transaction.category}\nจำนวนเงิน: ${formatCurrency(transaction.amount)} บาท\nวันที่: ${formatThaiDate(transaction.timestamp)}\nสถานะ: ${transaction.status}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'รายละเอียดรายการ',
          text: text,
        });
      } catch (error) {
        console.error('Error sharing', error);
      }
    } else {
      navigator.clipboard.writeText(text);
      // alert('คัดลอกรายละเอียดแล้ว');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-4 flex flex-col gap-3 relative overflow-hidden group hover:shadow-md hover:-translate-y-0.5 hover:bg-white/10 transition-all duration-200"
    >
      <div className="flex justify-between items-start">
        <div className="flex items-center gap-2">
          {transaction.type === AccountType.INCOME ? 
            <ArrowUpCircle className="text-green-900" size={20} /> : 
            <ArrowDownCircle className="text-red-900" size={20} />
          }
          <span className="text-xs font-bold opacity-60">{transaction.docNumber}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] opacity-50">{formatThaiDate(transaction.timestamp)}</span>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={handleShare} className="p-1 bg-white/80 rounded shadow-sm hover:bg-white text-blue-600" title="แชร์"><Share2 size={10}/></button>
            <button onClick={() => onEdit(transaction)} className="p-1 bg-white/80 rounded shadow-sm hover:bg-white" title="แก้ไข"><Edit2 size={10}/></button>
            <button onClick={() => onDelete(transaction.id!)} className="p-1 bg-white/80 rounded shadow-sm hover:bg-white text-red-600" title="ลบ"><Trash2 size={10}/></button>
          </div>
        </div>
      </div>
      
      <div className="flex-1">
        <h4 className="font-bold text-sm leading-tight">{transaction.category}</h4>
        <p className="text-xs opacity-70 line-clamp-1">{transaction.description}</p>
        {authorName && (
          <div className="flex items-center gap-1 mt-1 opacity-40">
            <User size={10} />
            <span className="text-[10px]">{authorName}</span>
          </div>
        )}
      </div>

      <div className="flex justify-between items-end">
        <div className="flex gap-1">
          {transaction.activityImage && (
            <button onClick={() => onImageClick(transaction.activityImage!)} className="w-8 h-8 rounded bg-black/5 overflow-hidden border border-black/10">
              <img src={transaction.activityImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </button>
          )}
          {transaction.documentImage && (
            <button onClick={() => onImageClick(transaction.documentImage!)} className="w-8 h-8 rounded bg-black/5 overflow-hidden border border-black/10">
              <img src={transaction.documentImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </button>
          )}
        </div>
        <div className="text-right">
          <div className={`text-lg font-bold ${transaction.type === AccountType.INCOME ? 'text-green-900' : 'text-red-900'}`}>
            {formatCurrency(transaction.amount)}
          </div>
          <div className={`text-[10px] ${
            transaction.status === TransactionStatus.COMPLETED ? 'text-green-600 font-bold' : 
            transaction.status === TransactionStatus.PENDING ? 'text-red-600 animate-pulse font-bold' : 
            'opacity-50'
          }`}>{transaction.status}</div>
        </div>
      </div>
    </motion.div>
  );
}

function AddTransactionModal({ onClose, onSubmit, userType, initialData, customCategories }: { 
  onClose: () => void, 
  onSubmit: (data: Partial<Transaction>) => void, 
  userType: UserType,
  initialData?: Transaction,
  customCategories: Category[]
}) {
  const [type, setType] = useState<AccountType>(initialData?.type || AccountType.INCOME);
  const [category, setCategory] = useState(initialData?.category || '');
  const [amount, setAmount] = useState(initialData?.amount?.toString() || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const getBangkokISO = (ts?: number) => {
    const d = ts ? new Date(ts) : new Date();
    // Bangkok is UTC+7. We add 7 hours to get the correct local time for the input field.
    const bangkokTime = new Date(d.getTime() + (7 * 60 * 60 * 1000));
    return bangkokTime.toISOString().slice(0, 16);
  };

  const [timestamp, setTimestamp] = useState<string>(getBangkokISO(initialData?.timestamp));
  const [activityImage, setActivityImage] = useState<string | null>(initialData?.activityImage || null);
  const [documentImage, setDocumentImage] = useState<string | null>(initialData?.documentImage || null);
  const [status, setStatus] = useState<TransactionStatus>(initialData?.status || TransactionStatus.PENDING);

  const staticCategories = getCategories(userType, type);
  const relevantCustomCategories = customCategories
    .filter(c => c.type === type && c.userType === userType)
    .map(c => c.name);
  
  const categories = [...staticCategories, ...relevantCustomCategories];

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const resized = await resizeImage(reader.result as string);
        setter(resized);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-[#d4af37] w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-white/30 overflow-y-auto max-h-[95vh]"
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-xl ${type === AccountType.INCOME ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}>
              {type === AccountType.INCOME ? <ArrowUpCircle size={20}/> : <ArrowDownCircle size={20}/>}
            </div>
            <h2 className="text-xl font-black">{initialData ? 'แก้ไขรายการบัญชี' : 'บันทึกรายการบัญชีใหม่'}</h2>
          </div>
          <button onClick={onClose} className="p-2 bg-black/10 hover:bg-black/20 rounded-full transition-colors"><X size={20}/></button>
        </div>

        <div className="space-y-4">
          <div className="flex gap-2 p-1 bg-black/10 rounded-lg">
            <button 
              onClick={() => setType(AccountType.INCOME)}
              className={`flex-1 py-2 rounded-md text-sm font-black transition-all ${type === AccountType.INCOME ? 'bg-white text-green-900 shadow' : 'opacity-60 hover:opacity-100'}`}
            >
              รายรับ
            </button>
            <button 
              onClick={() => setType(AccountType.EXPENSE)}
              className={`flex-1 py-2 rounded-md text-sm font-black transition-all ${type === AccountType.EXPENSE ? 'bg-white text-red-900 shadow' : 'opacity-60 hover:opacity-100'}`}
            >
              รายจ่าย
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">หมวดหมู่</label>
              <select 
                value={category} 
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-white/40 border-2 border-black/5 focus:border-black/20 rounded-lg p-2 text-sm outline-none font-bold transition-all"
              >
                <option value="">เลือกหมวดหมู่</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">จำนวนเงิน (฿)</label>
              <input 
                type="number" 
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white/40 border-2 border-black/5 focus:border-black/20 rounded-lg p-2 text-sm outline-none font-black"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">วันที่และเวลา</label>
              <div className="relative">
                <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 opacity-40" size={14} />
                <input 
                  type="datetime-local" 
                  value={timestamp}
                  onChange={(e) => setTimestamp(e.target.value)}
                  className="w-full bg-white/40 border-2 border-black/5 focus:border-black/20 rounded-lg p-2 pl-8 text-sm outline-none font-bold"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">สถานะรายการ</label>
              <select 
                value={status} 
                onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                className="w-full bg-white/40 border-2 border-black/5 focus:border-black/20 rounded-lg p-2 text-sm outline-none font-bold"
              >
                <option value={TransactionStatus.PENDING}>{TransactionStatus.PENDING}</option>
                <option value={TransactionStatus.COMPLETED}>{TransactionStatus.COMPLETED}</option>
                <option value={TransactionStatus.NOT_RECEIVED}>{TransactionStatus.NOT_RECEIVED}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-black uppercase tracking-wider opacity-70">รายละเอียดเพิ่มเติม</label>
            <textarea 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-white/40 border-2 border-black/5 focus:border-black/20 rounded-lg p-2 text-sm outline-none h-16 resize-none font-medium"
              placeholder="ระบุรายละเอียดของรายการนี้..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">รูปกิจกรรม</label>
              <div className="flex gap-1">
                <label className="flex-1 bg-white/40 border-2 border-black/5 hover:bg-white/60 rounded-lg p-2 flex items-center justify-center cursor-pointer transition-all gap-1">
                  <Camera size={14} className="opacity-60" />
                  <span className="text-[10px] font-black uppercase">ถ่ายรูป</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleImageUpload(e, setActivityImage)} />
                </label>
                <label className="flex-1 bg-white/40 border-2 border-black/5 hover:bg-white/60 rounded-lg p-2 flex items-center justify-center cursor-pointer transition-all gap-1">
                  <Upload size={14} className="opacity-60" />
                  <span className="text-[10px] font-black uppercase">อัปโหลด</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, setActivityImage)} />
                </label>
              </div>
              {activityImage && (
                <div className="relative w-full h-12 rounded-lg overflow-hidden border-2 border-green-500/30 mt-1">
                  <img src={activityImage} className="w-full h-full object-cover" />
                  <button onClick={() => setActivityImage(null)} className="absolute top-0.5 right-0.5 p-0.5 bg-red-500 text-white rounded-full"><X size={10}/></button>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-wider opacity-70">สำเนาเอกสาร</label>
              <div className="flex gap-1">
                <label className="flex-1 bg-white/40 border-2 border-black/5 hover:bg-white/60 rounded-lg p-2 flex items-center justify-center cursor-pointer transition-all gap-1">
                  <Camera size={14} className="opacity-60" />
                  <span className="text-[10px] font-black uppercase">ถ่ายรูป</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleImageUpload(e, setDocumentImage)} />
                </label>
                <label className="flex-1 bg-white/40 border-2 border-black/5 hover:bg-white/60 rounded-lg p-2 flex items-center justify-center cursor-pointer transition-all gap-1">
                  <Upload size={14} className="opacity-60" />
                  <span className="text-[10px] font-black uppercase">อัปโหลด</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, setDocumentImage)} />
                </label>
              </div>
              {documentImage && (
                <div className="relative w-full h-12 rounded-lg overflow-hidden border-2 border-green-500/30 mt-1">
                  <img src={documentImage} className="w-full h-full object-cover" />
                  <button onClick={() => setDocumentImage(null)} className="absolute top-0.5 right-0.5 p-0.5 bg-red-500 text-white rounded-full"><X size={10}/></button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 bg-black/10 hover:bg-black/20 text-black py-3 rounded-xl font-black transition-all text-sm"
          >
            ยกเลิก
          </button>
          <button 
            onClick={() => {
              const utcTimestamp = new Date(timestamp + ':00+07:00').getTime();
              
              onSubmit({ 
                type, 
                category, 
                amount: parseFloat(amount), 
                description, 
                timestamp: utcTimestamp,
                activityImage: activityImage || undefined, 
                documentImage: documentImage || undefined, 
                status 
              });
            }}
            disabled={!category || !amount}
            className="flex-[2] bg-black text-white py-3 rounded-xl font-black shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:translate-y-0 text-sm"
          >
            {initialData ? 'อัปเดตข้อมูลรายการ' : 'บันทึกข้อมูลลงสมุดบัญชี'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function CategoryManagementModal({ onClose, onSubmit, userType, initialData }: { 
  onClose: () => void, 
  onSubmit: (data: Partial<Category>) => void, 
  userType: UserType,
  initialData?: Category
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [type, setType] = useState<AccountType>(initialData?.type || AccountType.INCOME);

  return (
    <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-[#d4af37] w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/20"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold">{initialData ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่ใหม่'}</h2>
          <button onClick={onClose} className="p-2 bg-black/10 rounded-full"><X size={20}/></button>
        </div>

        <div className="space-y-4">
          <div className="flex gap-2 p-1 bg-black/10 rounded-lg">
            <button 
              onClick={() => setType(AccountType.INCOME)}
              className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${type === AccountType.INCOME ? 'bg-white shadow' : 'opacity-60'}`}
            >
              รายรับ
            </button>
            <button 
              onClick={() => setType(AccountType.EXPENSE)}
              className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${type === AccountType.EXPENSE ? 'bg-white shadow' : 'opacity-60'}`}
            >
              รายจ่าย
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold opacity-70">ชื่อหมวดหมู่</label>
            <input 
              type="text" 
              placeholder="เช่น ค่าเดินทาง, ค่าอาหารพิเศษ" 
              className="w-full bg-white/30 border border-black/10 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-black/20"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <button 
            onClick={() => onSubmit({ name, type, userType })}
            disabled={!name.trim()}
            className="w-full bg-black text-white py-3 rounded-xl font-bold shadow-lg disabled:opacity-50 mt-4"
          >
            {initialData ? 'อัปเดตหมวดหมู่' : 'บันทึกหมวดหมู่'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function ProfileModal({ 
  userProfile, 
  accentColor,
  onAccentColorChange,
  onClose, 
  onSave,
  onSignOut
}: { 
  userProfile: UserProfile | null, 
  accentColor: string,
  onAccentColorChange: (color: string) => void,
  onClose: () => void, 
  onSave: (name: string, type: UserType) => void,
  onSignOut: () => void
}) {
  const [name, setName] = useState(userProfile?.name || '');
  const [type, setType] = useState<UserType>(userProfile?.type || UserType.MONK);

  const colors = [
    { id: 'gold', name: 'ทอง', hex: '#d4af37' },
    { id: 'blue', name: 'น้ำเงิน', hex: '#3b82f6' },
    { id: 'purple', name: 'ม่วง', hex: '#8b5cf6' },
    { id: 'rose', name: 'ชมพู', hex: '#f43f5e' },
    { id: 'emerald', name: 'เขียว', hex: '#10b981' },
    { id: 'orange', name: 'ส้ม', hex: '#f97316' },
    { id: 'cream', name: 'ครีมเข้ม', hex: '#d97706' },
    { id: 'glass', name: 'กระจกฝ้าใส', hex: '#94a3b8' },
  ];

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#E4E3E0] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-white/20"
      >
        <div className="p-6 border-b border-black/10 flex justify-between items-center bg-white/30">
          <h2 className="text-xl font-bold">ตั้งค่าโปรไฟล์</h2>
          <button onClick={onClose} className="p-2 hover:bg-black/10 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-bold opacity-70">ชื่อที่แสดง</label>
            <input 
              type="text" 
              placeholder="ชื่อของคุณ" 
              className="w-full bg-white/50 border border-black/10 rounded-xl p-4 text-base outline-none focus:ring-2 focus:ring-black/20"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold opacity-70">ประเภทผู้ใช้งาน</label>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => setType(UserType.MONK)}
                className={`py-4 rounded-xl text-sm font-bold transition-all border ${type === UserType.MONK ? 'bg-black text-white border-black shadow-lg' : 'bg-white/50 border-black/10 hover:bg-white/80'}`}
              >
                พระภิกษุ/สามเณร
              </button>
              <button 
                onClick={() => setType(UserType.GENERAL)}
                className={`py-4 rounded-xl text-sm font-bold transition-all border ${type === UserType.GENERAL ? 'bg-black text-white border-black shadow-lg' : 'bg-white/50 border-black/10 hover:bg-white/80'}`}
              >
                บุคคลทั่วไป
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold opacity-70">สีธีม (Accent Color)</label>
            <div className="flex gap-3 flex-wrap">
              {colors.map(c => (
                <button
                  key={c.id}
                  onClick={() => onAccentColorChange(c.id)}
                  className={`w-10 h-10 rounded-full border-2 transition-transform ${accentColor === c.id ? 'scale-110 border-black shadow-md' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>

          <button 
            onClick={() => onSave(name, type)}
            disabled={!name.trim()}
            className="w-full bg-black text-white py-4 rounded-xl font-bold shadow-xl disabled:opacity-50 mt-4 hover:scale-[1.02] transition-transform"
          >
            บันทึกการเปลี่ยนแปลง
          </button>

          <button 
            onClick={onSignOut}
            className="w-full bg-red-50 text-red-600 py-4 rounded-xl font-bold border border-red-100 mt-2 hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
          >
            <LogOut size={18} />
            ออกจากระบบ
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function StorageInvoiceModal({ 
  transactions, 
  userProfile, 
  onClose 
}: { 
  transactions: Transaction[], 
  userProfile: UserProfile, 
  onClose: () => void 
}) {
  const [months, setMonths] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);

  // Calculate storage size
  const dataString = JSON.stringify(transactions);
  const totalBytes = new Blob([dataString]).size;
  const totalMB = totalBytes / (1024 * 1024);
  const totalGB = totalBytes / (1024 * 1024 * 1024);
  
  // Firebase Storage rate: $0.026 per GB -> ~0.91 THB
  // We'll use a minimum of 0.01 GB for display if it's too small
  const displayGB = Math.max(totalGB, 0.001);
  const ratePerGB = 0.91; // THB
  const costPerMonth = displayGB * ratePerGB;
  const totalCost = costPerMonth * months;

  const invoiceDate = new Date();
  const dueDate = new Date();
  dueDate.setMonth(dueDate.getMonth() + months);

  const handleDownloadInvoice = () => {
    setIsGenerating(true);
    setTimeout(() => {
      window.print();
      setIsGenerating(false);
    }, 500);
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-black/10 flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-black/10 flex justify-between items-center bg-gray-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              <Database size={24} />
            </div>
            <h2 className="text-xl font-bold">รายงานพื้นที่จัดเก็บ & ใบแจ้งหนี้</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-black/10 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-white" id="invoice-content">
          {/* Invoice Header */}
          <div className="flex justify-between items-start mb-8 border-b border-black/10 pb-6">
            <div>
              <h1 className="text-3xl font-black tracking-tight text-gray-900">INVOICE</h1>
              <p className="text-sm text-gray-500 mt-1">Firebase Storage Usage</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold">บริษัท คลาวด์ สตอเรจ จำกัด</p>
              <p className="text-xs text-gray-500">123 ถนนเทคโนโลยี กรุงเทพฯ 10110</p>
              <p className="text-xs text-gray-500 mt-2">วันที่: {formatThaiDate(invoiceDate.getTime())}</p>
              <p className="text-xs text-gray-500">ครบกำหนด: {formatThaiDate(dueDate.getTime())}</p>
            </div>
          </div>

          {/* Customer Info */}
          <div className="mb-8">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">เรียกเก็บเงินจาก</p>
            <p className="text-lg font-bold">{userProfile.name}</p>
            <p className="text-sm text-gray-600">อีเมล: {userProfile.email}</p>
            <p className="text-sm text-gray-600">ประเภท: {userProfile.type}</p>
          </div>

          {/* Usage Stats */}
          <div className="bg-blue-50 rounded-2xl p-6 mb-8 border border-blue-100">
            <h3 className="text-sm font-bold text-blue-900 mb-4 flex items-center gap-2">
              <Database size={16} />
              ข้อมูลการใช้งานปัจจุบัน
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-blue-700/70 font-medium">จำนวนรายการ</p>
                <p className="text-xl font-black text-blue-900">{transactions.length}</p>
              </div>
              <div>
                <p className="text-xs text-blue-700/70 font-medium">พื้นที่ที่ใช้ (MB)</p>
                <p className="text-xl font-black text-blue-900">{totalMB.toFixed(4)} MB</p>
              </div>
              <div>
                <p className="text-xs text-blue-700/70 font-medium">คิดเป็น GB</p>
                <p className="text-xl font-black text-blue-900">{displayGB.toFixed(6)} GB</p>
              </div>
            </div>
          </div>

          {/* Billing Details */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500">รายละเอียดค่าบริการ</h3>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold">ชำระล่วงหน้า:</label>
                <select 
                  value={months} 
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="bg-gray-100 border-none rounded-lg p-1 text-sm font-bold outline-none cursor-pointer"
                >
                  <option value={1}>1 เดือน</option>
                  <option value={3}>3 เดือน</option>
                  <option value={6}>6 เดือน</option>
                  <option value={12}>1 ปี</option>
                </select>
              </div>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-black/10">
                  <th className="text-left py-3 font-bold">รายการ</th>
                  <th className="text-right py-3 font-bold">อัตรา (THB/GB)</th>
                  <th className="text-right py-3 font-bold">จำนวนเดือน</th>
                  <th className="text-right py-3 font-bold">รวม (THB)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-black/5">
                  <td className="py-4">
                    <p className="font-bold">Firebase Storage</p>
                    <p className="text-xs text-gray-500">อ้างอิงอัตรา $0.026/GB (ประมาณ 0.91 บาท)</p>
                  </td>
                  <td className="py-4 text-right">{ratePerGB.toFixed(2)}</td>
                  <td className="py-4 text-right">{months}</td>
                  <td className="py-4 text-right font-bold">{totalCost.toFixed(4)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Total */}
          <div className="flex justify-end">
            <div className="w-1/2 bg-gray-50 rounded-xl p-4 border border-black/5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-600">ยอดรวมก่อนภาษี</span>
                <span className="text-sm font-medium">{totalCost.toFixed(4)} ฿</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-600">ภาษีมูลค่าเพิ่ม (7%)</span>
                <span className="text-sm font-medium">{(totalCost * 0.07).toFixed(4)} ฿</span>
              </div>
              <div className="flex justify-between items-center mt-4 pt-4 border-t border-black/10">
                <span className="text-base font-black">ยอดชำระสุทธิ</span>
                <span className="text-2xl font-black text-blue-600">{(totalCost * 1.07).toFixed(4)} ฿</span>
              </div>
            </div>
          </div>

          <div className="mt-8 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
            <p className="text-xs text-yellow-800 font-medium text-center">
              * เอกสารนี้เป็นเพียงใบแจ้งยอดค่าใช้บริการพื้นที่จัดเก็บข้อมูล (Invoice) สำหรับการอ้างอิงเท่านั้น<br/>
              ระบบนี้ไม่มีการชำระเงินผ่านระบบธนาคาร โปรดนำใบแจ้งหนี้นี้ไปชำระผ่านช่องทางที่กำหนด
            </p>
          </div>
        </div>

        <div className="p-6 border-t border-black/10 bg-gray-50 flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-bold bg-white border border-black/10 hover:bg-gray-50 transition-colors"
          >
            ปิด
          </button>
          <button 
            onClick={handleDownloadInvoice}
            disabled={isGenerating}
            className="flex-[2] py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 shadow-lg disabled:opacity-70"
          >
            {isGenerating ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Download size={18} />
                พิมพ์ / บันทึกเป็น PDF
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}