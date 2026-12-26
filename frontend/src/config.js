export const NAMES = { you: 'Husband', wife: 'Wife' } // change to your real names

export const CATEGORIES = {
  Housing: ['Rent', 'Mortgage', 'Conservancy and repairs', 'Furnishings'],
  Utilities: ['Electricity and water', 'Gas', 'Internet', 'Mobile'],
  Food: ['Groceries', 'Dining out', 'Food delivery', 'Coffee and snacks'],
  Transport: ['MRT and bus', 'Taxi and Grab', 'Petrol', 'Parking and ERP', 'Car loan and insurance'],
  Vacation: ['Flights', 'Hotels', 'Activities', 'Holiday food and shopping'],
  Gifts: ['Birthday', 'Festive and ang bao', 'Wedding', 'Anniversary', 'Baby and housewarming'],
  Shopping: ['Clothing', 'Electronics', 'Personal care'],
  Health: ['Clinic and dental', 'Pharmacy', 'Insurance premiums', 'Fitness'],
  Family: ['Parents allowance', 'Childcare', 'Education', 'Domestic helper'],
  Lifestyle: ['Entertainment', 'Subscriptions', 'Donations'],
  Other: ['Taxes', 'Fees', 'Miscellaneous'],
}
export const PALETTE = ['#4b45e8', '#12a5a0', '#f5a524', '#2583ea', '#ec4d68', '#9b5de5', '#f27a3f', '#3aae5c', '#d9579b', '#7a8b3c', '#8b90a8']
export const COLOURS = Object.fromEntries(Object.keys(CATEGORIES).map((k, i) => [k, PALETTE[i]]))

// Categories saved by your old app. They are only relabelled on screen, never rewritten.
export const LEGACY = {
  Groceries: ['Food', 'Groceries'], Dining: ['Food', 'Dining out'], Transport: ['Transport', 'Other'],
  Shopping: ['Shopping', 'Other'], Bills: ['Utilities', 'Other'], Travel: ['Vacation', 'Other'],
  Healthcare: ['Health', 'Other'], Other: ['Other', 'Miscellaneous'],
}

export const KINDS = {
  expense: { path: '/expenses', date: 'expense_date', user: 'paid_by_user_id', who: 'Paid by' },
  income: { path: '/incomes', date: 'income_date', user: 'user_id', who: 'Earned by', field: 'source', label: 'Source',
    options: ['Salary', 'Bonus', 'AWS (13th month)', 'Freelance', 'Dividends', 'Rental', 'Other'] },
  investment: { path: '/investments', date: 'invest_date', user: 'user_id', who: 'Invested by', field: 'asset_type', label: 'Type',
    options: ['Stocks', 'ETF', 'Unit trust', 'Bonds and T-bills', 'Crypto', 'SRS', 'CPF top-up', 'Fixed deposit'] },
}
