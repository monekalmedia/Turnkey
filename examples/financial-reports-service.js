// Financial Reports Service - PostgreSQL Implementation
const { Pool } = require('pg');

class FinancialReportsService {
    constructor() {
        this.pool = new Pool({
            connectionString: process.env.DATABASE_URL
        });
    }

    // Generate Trial Balance Report
    async generateTrialBalance(companyId, asOfDate) {
        const query = `
            SELECT 
                a.account_code,
                a.account_name,
                a.account_type,
                COALESCE(SUM(jel.debit_amount), 0) as total_debits,
                COALESCE(SUM(jel.credit_amount), 0) as total_credits,
                CASE 
                    WHEN a.account_type IN ('ASSET', 'EXPENSE') THEN 
                        COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0)
                    ELSE 
                        COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0)
                END as balance
            FROM accounts a
            LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
            LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id 
                AND je.status = 'POSTED'
                AND je.entry_date <= $2
            WHERE a.company_id = $1 AND a.is_active = true
            GROUP BY a.id, a.account_code, a.account_name, a.account_type
            HAVING COALESCE(SUM(jel.debit_amount), 0) != 0 OR COALESCE(SUM(jel.credit_amount), 0) != 0
            ORDER BY a.account_code;
        `;
        
        const result = await this.pool.query(query, [companyId, asOfDate]);
        
        // Verify trial balance balances (critical for accounting)
        const totalDebits = result.rows.reduce((sum, row) => sum + parseFloat(row.total_debits), 0);
        const totalCredits = result.rows.reduce((sum, row) => sum + parseFloat(row.total_credits), 0);
        
        if (Math.abs(totalDebits - totalCredits) > 0.01) {
            throw new Error('Trial Balance does not balance! Data integrity issue.');
        }
        
        return {
            asOfDate,
            accounts: result.rows,
            totalDebits,
            totalCredits,
            isBalanced: true
        };
    }

    // Generate Profit & Loss Statement
    async generateProfitLoss(companyId, startDate, endDate) {
        const query = `
            WITH revenue_accounts AS (
                SELECT 
                    a.account_name,
                    COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0) as amount
                FROM accounts a
                LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
                LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
                WHERE a.company_id = $1 
                    AND a.account_type = 'REVENUE'
                    AND je.entry_date BETWEEN $2 AND $3
                    AND je.status = 'POSTED'
                GROUP BY a.id, a.account_name
                HAVING COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0) != 0
            ),
            expense_accounts AS (
                SELECT 
                    a.account_name,
                    COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0) as amount
                FROM accounts a
                LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
                LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
                WHERE a.company_id = $1 
                    AND a.account_type = 'EXPENSE'
                    AND je.entry_date BETWEEN $2 AND $3
                    AND je.status = 'POSTED'
                GROUP BY a.id, a.account_name
                HAVING COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0) != 0
            )
            SELECT 
                'REVENUE' as section,
                account_name,
                amount
            FROM revenue_accounts
            UNION ALL
            SELECT 
                'EXPENSE' as section,
                account_name,
                amount
            FROM expense_accounts
            ORDER BY section DESC, account_name;
        `;
        
        const result = await this.pool.query(query, [companyId, startDate, endDate]);
        
        const revenue = result.rows
            .filter(row => row.section === 'REVENUE')
            .reduce((sum, row) => sum + parseFloat(row.amount), 0);
            
        const expenses = result.rows
            .filter(row => row.section === 'EXPENSE')
            .reduce((sum, row) => sum + parseFloat(row.amount), 0);
            
        const netIncome = revenue - expenses;
        
        return {
            period: { startDate, endDate },
            revenue: result.rows.filter(row => row.section === 'REVENUE'),
            expenses: result.rows.filter(row => row.section === 'EXPENSE'),
            totalRevenue: revenue,
            totalExpenses: expenses,
            netIncome,
            profitMargin: revenue > 0 ? (netIncome / revenue * 100) : 0
        };
    }

    // Balance Sheet Report
    async generateBalanceSheet(companyId, asOfDate) {
        const query = `
            SELECT 
                a.account_type,
                a.account_name,
                CASE 
                    WHEN a.account_type IN ('ASSET') THEN 
                        COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0)
                    WHEN a.account_type IN ('LIABILITY', 'EQUITY') THEN 
                        COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0)
                END as balance
            FROM accounts a
            LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
            LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id 
                AND je.status = 'POSTED'
                AND je.entry_date <= $2
            WHERE a.company_id = $1 
                AND a.account_type IN ('ASSET', 'LIABILITY', 'EQUITY')
                AND a.is_active = true
            GROUP BY a.account_type, a.account_name, a.account_code
            HAVING CASE 
                WHEN a.account_type IN ('ASSET') THEN 
                    COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0)
                WHEN a.account_type IN ('LIABILITY', 'EQUITY') THEN 
                    COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0)
            END != 0
            ORDER BY a.account_type, a.account_code;
        `;
        
        const result = await this.pool.query(query, [companyId, asOfDate]);
        
        const assets = result.rows.filter(row => row.account_type === 'ASSET');
        const liabilities = result.rows.filter(row => row.account_type === 'LIABILITY');
        const equity = result.rows.filter(row => row.account_type === 'EQUITY');
        
        const totalAssets = assets.reduce((sum, row) => sum + parseFloat(row.balance), 0);
        const totalLiabilities = liabilities.reduce((sum, row) => sum + parseFloat(row.balance), 0);
        const totalEquity = equity.reduce((sum, row) => sum + parseFloat(row.balance), 0);
        
        // Fundamental accounting equation: Assets = Liabilities + Equity
        const isBalanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01;
        
        if (!isBalanced) {
            throw new Error('Balance Sheet does not balance! Assets != Liabilities + Equity');
        }
        
        return {
            asOfDate,
            assets,
            liabilities,
            equity,
            totalAssets,
            totalLiabilities,
            totalEquity,
            isBalanced
        };
    }

    // Audit Trail Report (regulatory compliance)
    async generateAuditTrail(companyId, startDate, endDate, accountId = null) {
        let query = `
            SELECT 
                je.entry_number,
                je.entry_date,
                je.description,
                je.reference_number,
                a.account_code,
                a.account_name,
                jel.description as line_description,
                jel.debit_amount,
                jel.credit_amount,
                u.email as created_by,
                je.created_at,
                je.posted_at
            FROM journal_entries je
            JOIN journal_entry_lines jel ON je.id = jel.journal_entry_id
            JOIN accounts a ON jel.account_id = a.id
            LEFT JOIN users u ON je.created_by = u.id
            WHERE je.company_id = $1 
                AND je.entry_date BETWEEN $2 AND $3
                AND je.status = 'POSTED'
        `;
        
        const params = [companyId, startDate, endDate];
        
        if (accountId) {
            query += ' AND a.id = $4';
            params.push(accountId);
        }
        
        query += ' ORDER BY je.entry_date, je.entry_number, jel.line_number';
        
        const result = await this.pool.query(query, params);
        
        return {
            period: { startDate, endDate },
            entries: result.rows,
            totalEntries: result.rows.length
        };
    }
}

module.exports = FinancialReportsService;
