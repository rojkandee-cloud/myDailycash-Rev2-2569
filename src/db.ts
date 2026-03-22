/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Dexie, { type Table } from 'dexie';
import { Transaction, UserProfile } from './types';

export class MyDailyCashDB extends Dexie {
  transactions!: Table<Transaction>;
  profiles!: Table<UserProfile>;

  constructor() {
    super('MyDailyCashDB');
    this.version(1).stores({
      transactions: '++id, docNumber, timestamp, type, userType, category, status',
      profiles: '++id, name, type, lastUsed'
    });
  }
}

export const db = new MyDailyCashDB();
