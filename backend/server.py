from fastapi import FastAPI, APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Default user ID for non-authenticated app
DEFAULT_USER_ID = "default_user"

# ========== MODELS ==========

class ExpenseCreate(BaseModel):
    date: datetime
    amount: float
    category: str
    spent_on: str
    notes: Optional[str] = ""

class Expense(BaseModel):
    expense_id: str
    user_id: str
    date: datetime
    amount: float
    category: str
    spent_on: str
    notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ExpenseBatchCreate(BaseModel):
    expenses: List[ExpenseCreate]

class Category(BaseModel):
    category_id: str
    name: str

class CategoryCreate(BaseModel):
    name: str

class SpentOn(BaseModel):
    spenton_id: str
    name: str

class SpentOnCreate(BaseModel):
    name: str

class Settings(BaseModel):
    currency_symbol: str = "$"

class SettingsUpdate(BaseModel):
    currency_symbol: str

# ========== EXPENSES ENDPOINTS ==========

@api_router.get("/expenses")
async def get_expenses(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category: Optional[str] = None,
    spent_on: Optional[str] = None,
    limit: Optional[int] = None,
    skip: int = 0
):
    """Get expenses with optional filters"""
    query = {"user_id": DEFAULT_USER_ID}
    
    if start_date:
        query["date"] = {"$gte": datetime.fromisoformat(start_date.replace('Z', '+00:00'))}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
        else:
            query["date"] = {"$lte": datetime.fromisoformat(end_date.replace('Z', '+00:00'))}
    
    # Support multiple categories/spent_on (comma-separated)
    if category and category != "All":
        categories = [c.strip() for c in category.split(",")]
        if len(categories) == 1:
            query["category"] = categories[0]
        else:
            query["category"] = {"$in": categories}
    
    if spent_on and spent_on != "All":
        spent_ons = [s.strip() for s in spent_on.split(",")]
        if len(spent_ons) == 1:
            query["spent_on"] = spent_ons[0]
        else:
            query["spent_on"] = {"$in": spent_ons}
    
    cursor = db.expenses.find(query, {"_id": 0}).sort("date", -1).skip(skip)
    if limit:
        cursor = cursor.limit(limit)
    
    expenses = await cursor.to_list(1000)
    return expenses

@api_router.get("/expenses/today-total")
async def get_today_total():
    """Get today's total spending"""
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    pipeline = [
        {
            "$match": {
                "user_id": DEFAULT_USER_ID,
                "date": {"$gte": today_start, "$lt": today_end}
            }
        },
        {
            "$group": {
                "_id": None,
                "total": {"$sum": "$amount"}
            }
        }
    ]
    
    result = await db.expenses.aggregate(pipeline).to_list(1)
    total = result[0]["total"] if result else 0
    return {"total": total}

@api_router.get("/expenses/recent")
async def get_recent_expenses(limit: int = 5):
    """Get recent expenses"""
    expenses = await db.expenses.find(
        {"user_id": DEFAULT_USER_ID},
        {"_id": 0}
    ).sort("date", -1).limit(limit).to_list(limit)
    
    return expenses

@api_router.get("/expenses/stats")
async def get_expense_stats(start_date: Optional[str] = None, end_date: Optional[str] = None, all_time: Optional[str] = None):
    """Get expense statistics"""
    query = {"user_id": DEFAULT_USER_ID}
    
    # If all_time is set, don't filter by date
    if all_time != "true":
        # Default to current month if no dates provided
        if not start_date and not end_date:
            now = datetime.now(timezone.utc)
            start_date = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
            # Get last day of month
            if now.month == 12:
                end_date = now.replace(year=now.year + 1, month=1, day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
            else:
                end_date = now.replace(month=now.month + 1, day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
        
        if start_date:
            query["date"] = {"$gte": datetime.fromisoformat(start_date.replace('Z', '+00:00'))}
        if end_date:
            if "date" in query:
                query["date"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
            else:
                query["date"] = {"$lte": datetime.fromisoformat(end_date.replace('Z', '+00:00'))}
    
    # Total spent
    total_pipeline = [
        {"$match": query},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}, "count": {"$sum": 1}}}
    ]
    total_result = await db.expenses.aggregate(total_pipeline).to_list(1)
    total_spent = total_result[0]["total"] if total_result else 0
    transaction_count = total_result[0]["count"] if total_result else 0
    
    # By category
    category_pipeline = [
        {"$match": query},
        {"$group": {"_id": "$category", "total": {"$sum": "$amount"}}}
    ]
    category_result = await db.expenses.aggregate(category_pipeline).to_list(100)
    by_category = {item["_id"]: item["total"] for item in category_result}
    highest_category = max(by_category, key=by_category.get) if by_category else None
    
    # By spent_on
    spenton_pipeline = [
        {"$match": query},
        {"$group": {"_id": "$spent_on", "total": {"$sum": "$amount"}}}
    ]
    spenton_result = await db.expenses.aggregate(spenton_pipeline).to_list(100)
    by_spenton = {item["_id"]: item["total"] for item in spenton_result}
    
    # By day
    day_pipeline = [
        {"$match": query},
        {
            "$group": {
                "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$date"}},
                "total": {"$sum": "$amount"}
            }
        }
    ]
    day_result = await db.expenses.aggregate(day_pipeline).to_list(100)
    by_day = {item["_id"]: item["total"] for item in day_result}
    highest_day = max(by_day, key=by_day.get) if by_day else None
    
    return {
        "total_spent": total_spent,
        "transaction_count": transaction_count,
        "highest_category": highest_category,
        "highest_category_amount": by_category.get(highest_category, 0) if highest_category else 0,
        "highest_day": highest_day,
        "highest_day_amount": by_day.get(highest_day, 0) if highest_day else 0,
        "by_category": by_category,
        "by_spenton": by_spenton,
        "by_day": by_day
    }

@api_router.get("/expenses/profile-stats")
async def get_profile_stats():
    """Get all-time profile statistics"""
    # Total expenses and amount
    total_pipeline = [
        {"$match": {"user_id": DEFAULT_USER_ID}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}, "count": {"$sum": 1}}}
    ]
    total_result = await db.expenses.aggregate(total_pipeline).to_list(1)
    total_spent = total_result[0]["total"] if total_result else 0
    total_count = total_result[0]["count"] if total_result else 0
    
    # Most used category
    category_pipeline = [
        {"$match": {"user_id": DEFAULT_USER_ID}},
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    category_result = await db.expenses.aggregate(category_pipeline).to_list(1)
    most_used_category = category_result[0]["_id"] if category_result else None
    
    # Most frequent spent_on
    spenton_pipeline = [
        {"$match": {"user_id": DEFAULT_USER_ID}},
        {"$group": {"_id": "$spent_on", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    spenton_result = await db.expenses.aggregate(spenton_pipeline).to_list(1)
    most_frequent_spenton = spenton_result[0]["_id"] if spenton_result else None
    
    return {
        "total_expenses": total_count,
        "total_spent": total_spent,
        "most_used_category": most_used_category,
        "most_frequent_spenton": most_frequent_spenton
    }

@api_router.post("/expenses")
async def create_expense(expense: ExpenseCreate):
    """Create a new expense"""
    expense_id = f"exp_{uuid.uuid4().hex[:12]}"
    expense_doc = {
        "expense_id": expense_id,
        "user_id": DEFAULT_USER_ID,
        "date": expense.date,
        "amount": expense.amount,
        "category": expense.category,
        "spent_on": expense.spent_on,
        "notes": expense.notes or "",
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.expenses.insert_one(expense_doc)
    
    # Auto-add category if not exists
    existing_category = await db.categories.find_one({"name": expense.category})
    if not existing_category:
        await db.categories.insert_one({
            "category_id": f"cat_{uuid.uuid4().hex[:8]}",
            "name": expense.category
        })
    
    # Auto-add spent_on if not exists
    existing_spenton = await db.spenton.find_one({"name": expense.spent_on})
    if not existing_spenton:
        await db.spenton.insert_one({
            "spenton_id": f"sp_{uuid.uuid4().hex[:8]}",
            "name": expense.spent_on
        })
    
    # Return without _id
    expense_doc.pop("_id", None)
    return {"expense_id": expense_id, **expense_doc}

@api_router.post("/expenses/batch")
async def create_expenses_batch(batch: ExpenseBatchCreate):
    """Create multiple expenses (for XLSX import)"""
    expenses_to_insert = []
    new_categories = set()
    new_spentons = set()
    
    for exp in batch.expenses:
        expense_id = f"exp_{uuid.uuid4().hex[:12]}"
        expenses_to_insert.append({
            "expense_id": expense_id,
            "user_id": DEFAULT_USER_ID,
            "date": exp.date,
            "amount": exp.amount,
            "category": exp.category,
            "spent_on": exp.spent_on,
            "notes": exp.notes or "",
            "created_at": datetime.now(timezone.utc)
        })
        new_categories.add(exp.category)
        new_spentons.add(exp.spent_on)
    
    if expenses_to_insert:
        await db.expenses.insert_many(expenses_to_insert)
    
    # Auto-add new categories
    for cat_name in new_categories:
        existing = await db.categories.find_one({"name": cat_name})
        if not existing:
            await db.categories.insert_one({
                "category_id": f"cat_{uuid.uuid4().hex[:8]}",
                "name": cat_name
            })
    
    # Auto-add new spent_ons
    for sp_name in new_spentons:
        existing = await db.spenton.find_one({"name": sp_name})
        if not existing:
            await db.spenton.insert_one({
                "spenton_id": f"sp_{uuid.uuid4().hex[:8]}",
                "name": sp_name
            })
    
    return {"imported": len(expenses_to_insert)}

@api_router.put("/expenses/{expense_id}")
async def update_expense(expense_id: str, expense: ExpenseCreate):
    """Update an expense"""
    result = await db.expenses.update_one(
        {"expense_id": expense_id, "user_id": DEFAULT_USER_ID},
        {"$set": {
            "date": expense.date,
            "amount": expense.amount,
            "category": expense.category,
            "spent_on": expense.spent_on,
            "notes": expense.notes or ""
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    # Auto-add category if not exists
    existing_category = await db.categories.find_one({"name": expense.category})
    if not existing_category:
        await db.categories.insert_one({
            "category_id": f"cat_{uuid.uuid4().hex[:8]}",
            "name": expense.category
        })
    
    # Auto-add spent_on if not exists
    existing_spenton = await db.spenton.find_one({"name": expense.spent_on})
    if not existing_spenton:
        await db.spenton.insert_one({
            "spenton_id": f"sp_{uuid.uuid4().hex[:8]}",
            "name": expense.spent_on
        })
    
    return {"message": "Expense updated"}

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str):
    """Delete an expense"""
    result = await db.expenses.delete_one({
        "expense_id": expense_id,
        "user_id": DEFAULT_USER_ID
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    return {"message": "Expense deleted"}

# ========== CATEGORIES ENDPOINTS ==========

@api_router.get("/categories")
async def get_categories():
    """Get all categories"""
    categories = await db.categories.find({}, {"_id": 0}).to_list(100)
    return categories

@api_router.post("/categories")
async def create_category(category: CategoryCreate):
    """Create a new category"""
    existing = await db.categories.find_one({"name": category.name})
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")
    
    category_id = f"cat_{uuid.uuid4().hex[:8]}"
    await db.categories.insert_one({
        "category_id": category_id,
        "name": category.name
    })
    return {"category_id": category_id, "name": category.name}

@api_router.put("/categories/{category_id}")
async def update_category(category_id: str, category: CategoryCreate):
    """Update a category"""
    result = await db.categories.update_one(
        {"category_id": category_id},
        {"$set": {"name": category.name}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"category_id": category_id, "name": category.name}

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str):
    """Delete a category"""
    result = await db.categories.delete_one({"category_id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"message": "Category deleted"}

# ========== SPENT ON ENDPOINTS ==========

@api_router.get("/spenton")
async def get_spentons():
    """Get all spent-on entries"""
    spentons = await db.spenton.find({}, {"_id": 0}).to_list(100)
    return spentons

@api_router.post("/spenton")
async def create_spenton(spenton: SpentOnCreate):
    """Create a new spent-on entry"""
    existing = await db.spenton.find_one({"name": spenton.name})
    if existing:
        raise HTTPException(status_code=400, detail="Spent On entry already exists")
    
    spenton_id = f"sp_{uuid.uuid4().hex[:8]}"
    await db.spenton.insert_one({
        "spenton_id": spenton_id,
        "name": spenton.name
    })
    return {"spenton_id": spenton_id, "name": spenton.name}

@api_router.put("/spenton/{spenton_id}")
async def update_spenton(spenton_id: str, spenton: SpentOnCreate):
    """Update a spent-on entry"""
    result = await db.spenton.update_one(
        {"spenton_id": spenton_id},
        {"$set": {"name": spenton.name}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Spent On entry not found")
    return {"spenton_id": spenton_id, "name": spenton.name}

@api_router.delete("/spenton/{spenton_id}")
async def delete_spenton(spenton_id: str):
    """Delete a spent-on entry"""
    result = await db.spenton.delete_one({"spenton_id": spenton_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Spent On entry not found")
    return {"message": "Spent On deleted"}

# ========== SETTINGS ENDPOINTS ==========

@api_router.get("/settings")
async def get_settings():
    """Get app settings"""
    settings = await db.settings.find_one({}, {"_id": 0})
    if not settings:
        return {"currency_symbol": "$"}
    return settings

@api_router.put("/settings")
async def update_settings(settings: SettingsUpdate):
    """Update app settings"""
    await db.settings.update_one(
        {},
        {"$set": {"currency_symbol": settings.currency_symbol}},
        upsert=True
    )
    return {"currency_symbol": settings.currency_symbol}

# ========== CLEAR DATA ENDPOINT ==========

@api_router.delete("/expenses/clear-all")
async def clear_all_expenses():
    """Clear all expenses"""
    result = await db.expenses.delete_many({"user_id": DEFAULT_USER_ID})
    return {"deleted": result.deleted_count}

# ========== ROOT ENDPOINT ==========

@api_router.get("/")
async def root():
    return {"message": "DailySpend API v1.0"}

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========== STARTUP EVENT - SEED DATA ==========

@app.on_event("startup")
async def startup_event():
    """Seed default data on startup"""
    # Seed default categories
    default_categories = [
        "Food", "Transport", "Groceries", "Entertainment",
        "Utilities", "Health", "Shopping", "Other"
    ]
    
    for cat_name in default_categories:
        existing = await db.categories.find_one({"name": cat_name})
        if not existing:
            await db.categories.insert_one({
                "category_id": f"cat_{uuid.uuid4().hex[:8]}",
                "name": cat_name
            })
    
    # Seed default settings
    settings = await db.settings.find_one({})
    if not settings:
        await db.settings.insert_one({"currency_symbol": "$"})
    
    logger.info("Default data seeded successfully")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
