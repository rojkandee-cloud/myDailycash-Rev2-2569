/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum AccountType {
  INCOME = 'รายรับ',
  EXPENSE = 'รายจ่าย',
}

export enum UserType {
  MONK = 'พระภิกษุ',
  GENERAL = 'บุคคลทั่วไป',
}

export enum TransactionStatus {
  PENDING = 'รอตรวจสอบ',
  COMPLETED = 'รับเรียบร้อยแล้ว',
  NOT_RECEIVED = 'ยังไม่ได้รับ',
}

export interface Transaction {
  id?: string;
  docNumber: string;
  timestamp: number; // UTC+7 timestamp
  type: AccountType;
  userType: UserType;
  category: string;
  description: string;
  amount: number;
  activityImage?: string; // Base64
  documentImage?: string; // Base64
  status: TransactionStatus;
  authorUid: string;
}

export interface UserProfile {
  name: string;
  type: UserType;
  email: string;
  role: 'admin' | 'user';
  status?: 'active' | 'suspended';
}

export interface Category {
  id?: string;
  name: string;
  type: AccountType;
  userType: UserType;
  authorUid: string;
}
