import { describe, it, expect } from 'vitest'
import type { Transaction } from '../../types'

interface Account {
  id: string
  name: string
  initialBalance: number
}

// อัลกอริทึมจำลองการคำนวณยอดเงินของแต่ละบัญชีแบบไดนามิกจากธุรกรรม
function calculateAccountBalances(accounts: Account[], transactions: Transaction[]): Record<string, number> {
  const balances: Record<string, number> = {}
  
  accounts.forEach((acc) => {
    balances[acc.id] = acc.initialBalance
  })

  transactions.forEach((tx) => {
    // ถ้าไม่ระบุ accountId ให้ตกไปที่บัญชีแรก
    const accId = tx.accountId || (accounts[0]?.id ?? '')
    if (accId) {
      if (tx.type === 'income') {
        balances[accId] = (balances[accId] || 0) + tx.amount
      } else if (tx.type === 'expense') {
        balances[accId] = (balances[accId] || 0) - tx.amount
      }
    }
  })

  return balances
}

describe('Account Balances Calculation', () => {
  const mockAccounts: Account[] = [
    { id: 'acc1', name: 'Cash', initialBalance: 100 },
    { id: 'acc2', name: 'KBank', initialBalance: 1000 },
    { id: 'acc3', name: 'Credit Card', initialBalance: -500 },
  ]

  it('should start with initial balances if no transactions exist', () => {
    const result = calculateAccountBalances(mockAccounts, [])
    expect(result['acc1']).toBe(100)
    expect(result['acc2']).toBe(1000)
    expect(result['acc3']).toBe(-500)
  })

  it('should add income to corresponding account', () => {
    const txs: Transaction[] = [
      {
        id: 'tx1',
        type: 'income',
        amount: 250,
        category: 'salary',
        note: 'Freelance work',
        date: '2026-07-08',
        createdAt: Date.now(),
        accountId: 'acc2',
      },
    ]
    const result = calculateAccountBalances(mockAccounts, txs)
    expect(result['acc2']).toBe(1250) // 1000 + 250
    expect(result['acc1']).toBe(100)  // Unchanged
  })

  it('should subtract expense from corresponding account', () => {
    const txs: Transaction[] = [
      {
        id: 'tx1',
        type: 'expense',
        amount: 80,
        category: 'food',
        note: 'Lunch',
        date: '2026-07-08',
        createdAt: Date.now(),
        accountId: 'acc1',
      },
    ]
    const result = calculateAccountBalances(mockAccounts, txs)
    expect(result['acc1']).toBe(20)  // 100 - 80
    expect(result['acc2']).toBe(1000) // Unchanged
  })

  it('should fallback to first account if accountId is missing', () => {
    const txs: Transaction[] = [
      {
        id: 'tx1',
        type: 'expense',
        amount: 40,
        category: 'transport',
        note: 'Bus',
        date: '2026-07-08',
        createdAt: Date.now(),
      },
    ]
    const result = calculateAccountBalances(mockAccounts, txs)
    expect(result['acc1']).toBe(60) // Falls back to acc1: 100 - 40
  })

  it('should correctly aggregate multiple complex transactions', () => {
    const txs: Transaction[] = [
      { id: 't1', type: 'income', amount: 500, category: 'salary', note: 'Gift', date: '2026-07-08', createdAt: 1, accountId: 'acc1' },
      { id: 't2', type: 'expense', amount: 120, category: 'food', note: 'Dinner', date: '2026-07-08', createdAt: 2, accountId: 'acc2' },
      { id: 't3', type: 'expense', amount: 300, category: 'shopping', note: 'Clothes', date: '2026-07-08', createdAt: 3, accountId: 'acc3' },
      { id: 't4', type: 'income', amount: 1500, category: 'salary', note: 'Salary', date: '2026-07-08', createdAt: 4, accountId: 'acc2' },
    ]
    const result = calculateAccountBalances(mockAccounts, txs)
    expect(result['acc1']).toBe(600)   // 100 + 500
    expect(result['acc2']).toBe(2380)  // 1000 - 120 + 1500
    expect(result['acc3']).toBe(-800)  // -500 - 300
  })
})
