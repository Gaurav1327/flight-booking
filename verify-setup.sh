#!/bin/bash

echo "🔍 Verifying Flight Booking API Setup..."
echo ""

# Check Node.js
if command -v node &> /dev/null
then
    NODE_VERSION=$(node -v)
    echo "✅ Node.js installed: $NODE_VERSION"
else
    echo "❌ Node.js not found. Please install Node.js v16+"
    exit 1
fi

# Check npm
if command -v npm &> /dev/null
then
    NPM_VERSION=$(npm -v)
    echo "✅ npm installed: $NPM_VERSION"
else
    echo "❌ npm not found"
    exit 1
fi

# Check PostgreSQL
if command -v psql &> /dev/null
then
    POSTGRES_VERSION=$(psql --version)
    echo "✅ PostgreSQL installed: $POSTGRES_VERSION"
else
    echo "❌ PostgreSQL not found. Please install PostgreSQL"
    exit 1
fi

# Check if node_modules exists
if [ -d "node_modules" ]; then
    echo "✅ Dependencies installed"
else
    echo "⚠️  Dependencies not installed. Run: npm install"
fi

# Check if .env exists
if [ -f ".env" ]; then
    echo "✅ .env file exists"
else
    echo "⚠️  .env file not found. Default values will be used."
fi

echo ""
echo "📋 Next Steps:"
echo "1. Run: npm install (if not done)"
echo "2. Run: npm run db:setup"
echo "3. Run: npm run db:seed"
echo "4. Run: npm test"
echo ""
echo "📖 See QUICKSTART.md for detailed instructions"

