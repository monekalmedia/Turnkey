-- Financial Reporting Schema - Why PostgreSQL is Better Than DynamoDB
-- This demonstrates complex relational data that requires ACID transactions

-- Companies (Multi-tenant)
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    tax_id VARCHAR(50) UNIQUE NOT NULL,
    industry VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Chart of Accounts (Hierarchical structure)
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    account_code VARCHAR(20) NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE
    parent_account_id UUID REFERENCES accounts(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(company_id, account_code)
);

-- Journal Entries (Double-entry bookkeeping)
CREATE TABLE journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    entry_number VARCHAR(50) NOT NULL,
    entry_date DATE NOT NULL,
    description TEXT NOT NULL,
    reference_number VARCHAR(100),
    total_debit DECIMAL(15,2) NOT NULL,
    total_credit DECIMAL(15,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'DRAFT', -- DRAFT, POSTED, REVERSED
    created_by UUID REFERENCES users(id),
    posted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT balanced_entry CHECK (total_debit = total_credit),
    UNIQUE(company_id, entry_number)
);

-- Journal Entry Lines (Individual debits/credits)
CREATE TABLE journal_entry_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE CASCADE,
    account_id UUID REFERENCES accounts(id),
    line_number INTEGER NOT NULL,
    description TEXT,
    debit_amount DECIMAL(15,2) DEFAULT 0,
    credit_amount DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT debit_or_credit CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR 
        (credit_amount > 0 AND debit_amount = 0)
    )
);

-- Financial Periods (for period-end closing)
CREATE TABLE financial_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    period_name VARCHAR(50) NOT NULL, -- "2024-Q1", "January 2024"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_closed BOOLEAN DEFAULT false,
    closed_by UUID REFERENCES users(id),
    closed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Budgets (for variance analysis)
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    account_id UUID REFERENCES accounts(id),
    financial_period_id UUID REFERENCES financial_periods(id),
    budgeted_amount DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_journal_entries_company_date ON journal_entries(company_id, entry_date);
CREATE INDEX idx_journal_entry_lines_account ON journal_entry_lines(account_id);
CREATE INDEX idx_accounts_company_type ON accounts(company_id, account_type);
CREATE INDEX idx_financial_periods_company ON financial_periods(company_id, start_date, end_date);

-- Complex Financial Reporting Query Example
-- Trial Balance Report (impossible to do efficiently in DynamoDB)
CREATE OR REPLACE VIEW trial_balance AS
SELECT 
    c.name as company_name,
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
FROM companies c
JOIN accounts a ON c.id = a.company_id
LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id 
    AND je.status = 'POSTED'
WHERE a.is_active = true
GROUP BY c.id, c.name, a.id, a.account_code, a.account_name, a.account_type
ORDER BY c.name, a.account_code;

-- Income Statement (Profit & Loss) - Complex aggregation
CREATE OR REPLACE FUNCTION generate_income_statement(
    p_company_id UUID,
    p_start_date DATE,
    p_end_date DATE
) RETURNS TABLE (
    account_type VARCHAR,
    account_name VARCHAR,
    amount DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        a.account_type::VARCHAR,
        a.account_name::VARCHAR,
        CASE 
            WHEN a.account_type = 'REVENUE' THEN 
                COALESCE(SUM(jel.credit_amount), 0) - COALESCE(SUM(jel.debit_amount), 0)
            WHEN a.account_type = 'EXPENSE' THEN 
                COALESCE(SUM(jel.debit_amount), 0) - COALESCE(SUM(jel.credit_amount), 0)
        END as amount
    FROM accounts a
    LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
    LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id
    WHERE a.company_id = p_company_id
        AND a.account_type IN ('REVENUE', 'EXPENSE')
        AND je.entry_date BETWEEN p_start_date AND p_end_date
        AND je.status = 'POSTED'
    GROUP BY a.account_type, a.account_name, a.account_code
    ORDER BY a.account_type DESC, a.account_code;
END;
$$ LANGUAGE plpgsql;
