from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import pandas as pd
import io
from pymongo import ASCENDING, DESCENDING


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class MainData(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    opposition_number: str
    application_ref_number: str
    class_field: str = Field(alias="class")
    proprietor_code: str
    proprietor_name: str
    proprietor_address: str
    agent_code: str
    agent_name: str
    agent_address: str
    jurisdiction_state: str
    jurisdiction_district: str
    opponent_code: str
    opponent_name: str
    opponent_address: str
    opponent_agent_name: str
    opponent_agent_address: str
    scraped_date: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Agent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    agent_code: str
    agent_name: str
    agent_address: str
    phone_number: str = ""
    notes: str = ""
    lead: str = ""
    scraped_date: str  # Min date when this agent first appeared
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Proprietor(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    proprietor_code: str
    proprietor_name: str
    proprietor_address: str
    phone_number: str = ""
    notes: str = ""
    lead: str = ""
    scraped_date: str  # Min date when this proprietor first appeared
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AgentUpdate(BaseModel):
    phone_number: Optional[str] = None
    notes: Optional[str] = None
    lead: Optional[str] = None

class ProprietorUpdate(BaseModel):
    phone_number: Optional[str] = None
    notes: Optional[str] = None
    lead: Optional[str] = None

class UploadResponse(BaseModel):
    message: str
    records_processed: int
    agents_updated: int
    proprietors_updated: int


@api_router.get("/")
async def root():
    return {"message": "Data Scraper Dashboard API"}


@api_router.post("/upload-csv", response_model=UploadResponse)
async def upload_csv(file: UploadFile = File(...)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are allowed")
    
    try:
        # Read CSV file
        contents = await file.read()
        df = pd.read_csv(io.StringIO(contents.decode('utf-8')))
        
        # Clean column names
        df.columns = df.columns.str.strip()
        
        # Process maindata
        records_processed = 0
        for _, row in df.iterrows():
            maindata = {
                "opposition_number": str(row['Opposition Number']).strip(),
                "application_ref_number": str(row['Application Ref Number']).strip(),
                "class_field": str(row['Class']).strip(),
                "proprietor_code": str(row['Proprietor Code']).strip(),
                "proprietor_name": str(row['Proprietor Name']).strip(),
                "proprietor_address": str(row['Proprietor Address']).strip(),
                "agent_code": str(row['Agent Code']).strip(),
                "agent_name": str(row['Agent Name']).strip(),
                "agent_address": str(row['Agent Address']).strip(),
                "jurisdiction_state": str(row['Jurisdiction State']).strip(),
                "jurisdiction_district": str(row['Jurisdiction District']).strip(),
                "opponent_code": str(row['Opponent Code']).strip(),
                "opponent_name": str(row['Opponent Name']).strip(),
                "opponent_address": str(row['Opponent Address']).strip(),
                "opponent_agent_name": str(row['Opponent Agent Name']).strip(),
                "opponent_agent_address": str(row['Opponent Agent Address']).strip(),
                "scraped_date": str(row['scraped_date']).strip(),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            
            # Upsert based on opposition_number
            await db.maindata.update_one(
                {"opposition_number": maindata["opposition_number"]},
                {"$set": maindata},
                upsert=True
            )
            records_processed += 1
        
        # Process agents
        agents_updated = await process_agents()
        
        # Process proprietors
        proprietors_updated = await process_proprietors()
        
        return UploadResponse(
            message="CSV uploaded successfully",
            records_processed=records_processed,
            agents_updated=agents_updated,
            proprietors_updated=proprietors_updated
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing CSV: {str(e)}")


async def process_agents():
    # Get all unique agents from maindata
    pipeline = [
        {
            "$group": {
                "_id": None,
                "agents": {
                    "$push": {
                        "name": "$agent_name",
                        "address": "$agent_address",
                        "code": "$agent_code",
                        "scraped_date": "$scraped_date"
                    }
                },
                "opponent_agents": {
                    "$push": {
                        "name": "$opponent_agent_name",
                        "address": "$opponent_agent_address",
                        "code": "$opponent_code",
                        "scraped_date": "$scraped_date"
                    }
                }
            }
        }
    ]
    
    result = await db.maindata.aggregate(pipeline).to_list(1)
    if not result:
        return 0
    
    all_agents = {}
    
    # Process regular agents
    for agent in result[0]['agents']:
        name = str(agent['name']).strip()
        if name and name != 'nan' and name != '':
            if name not in all_agents:
                all_agents[name] = {
                    'agent_code': str(agent['code']).strip(),
                    'agent_name': name,
                    'agent_address': str(agent['address']).strip(),
                    'scraped_date': agent['scraped_date']
                }
            else:
                # Keep the earliest date
                if agent['scraped_date'] < all_agents[name]['scraped_date']:
                    all_agents[name]['scraped_date'] = agent['scraped_date']
    
    # Process opponent agents
    for agent in result[0]['opponent_agents']:
        name = str(agent['name']).strip()
        if name and name != 'nan' and name != '':
            if name not in all_agents:
                all_agents[name] = {
                    'agent_code': str(agent['code']).strip(),
                    'agent_name': name,
                    'agent_address': str(agent['address']).strip(),
                    'scraped_date': agent['scraped_date']
                }
            else:
                # Merge addresses and keep earliest date
                existing_addr = all_agents[name]['agent_address']
                new_addr = str(agent['address']).strip()
                if new_addr and new_addr != 'nan' and new_addr not in existing_addr:
                    all_agents[name]['agent_address'] += f", {new_addr}"
                
                if agent['scraped_date'] < all_agents[name]['scraped_date']:
                    all_agents[name]['scraped_date'] = agent['scraped_date']
    
    # Upsert agents
    count = 0
    for agent_data in all_agents.values():
        await db.agents.update_one(
            {"agent_name": agent_data['agent_name']},
            {
                "$set": {
                    **agent_data,
                    "created_at": datetime.now(timezone.utc).isoformat()
                },
                "$setOnInsert": {
                    "id": str(uuid.uuid4()),
                    "phone_number": "",
                    "notes": "",
                    "lead": ""
                }
            },
            upsert=True
        )
        count += 1
    
    return count


async def process_proprietors():
    # Get all unique proprietors from maindata
    pipeline = [
        {
            "$group": {
                "_id": None,
                "proprietors": {
                    "$push": {
                        "name": "$proprietor_name",
                        "address": "$proprietor_address",
                        "code": "$proprietor_code",
                        "scraped_date": "$scraped_date"
                    }
                },
                "opponents": {
                    "$push": {
                        "name": "$opponent_name",
                        "address": "$opponent_address",
                        "code": "$opponent_code",
                        "scraped_date": "$scraped_date"
                    }
                }
            }
        }
    ]
    
    result = await db.maindata.aggregate(pipeline).to_list(1)
    if not result:
        return 0
    
    all_proprietors = {}
    
    # Process regular proprietors
    for prop in result[0]['proprietors']:
        name = str(prop['name']).strip()
        if name and name != 'nan' and name != '':
            if name not in all_proprietors:
                all_proprietors[name] = {
                    'proprietor_code': str(prop['code']).strip(),
                    'proprietor_name': name,
                    'proprietor_address': str(prop['address']).strip(),
                    'scraped_date': prop['scraped_date']
                }
            else:
                # Keep the earliest date
                if prop['scraped_date'] < all_proprietors[name]['scraped_date']:
                    all_proprietors[name]['scraped_date'] = prop['scraped_date']
    
    # Process opponents
    for prop in result[0]['opponents']:
        name = str(prop['name']).strip()
        if name and name != 'nan' and name != '':
            if name not in all_proprietors:
                all_proprietors[name] = {
                    'proprietor_code': str(prop['code']).strip(),
                    'proprietor_name': name,
                    'proprietor_address': str(prop['address']).strip(),
                    'scraped_date': prop['scraped_date']
                }
            else:
                # Merge addresses and keep earliest date
                existing_addr = all_proprietors[name]['proprietor_address']
                new_addr = str(prop['address']).strip()
                if new_addr and new_addr != 'nan' and new_addr not in existing_addr:
                    all_proprietors[name]['proprietor_address'] += f", {new_addr}"
                
                if prop['scraped_date'] < all_proprietors[name]['scraped_date']:
                    all_proprietors[name]['scraped_date'] = prop['scraped_date']
    
    # Upsert proprietors
    count = 0
    for prop_data in all_proprietors.values():
        await db.proprietors.update_one(
            {"proprietor_name": prop_data['proprietor_name']},
            {
                "$set": {
                    **prop_data,
                    "created_at": datetime.now(timezone.utc).isoformat()
                },
                "$setOnInsert": {
                    "id": str(uuid.uuid4()),
                    "phone_number": "",
                    "notes": "",
                    "lead": ""
                }
            },
            upsert=True
        )
        count += 1
    
    return count


@api_router.get("/maindata")
async def get_maindata():
    # Get max scraped_date for highlighting
    max_date_result = await db.maindata.aggregate([
        {"$group": {"_id": None, "max_date": {"$max": "$scraped_date"}}}
    ]).to_list(1)
    
    max_date = max_date_result[0]['max_date'] if max_date_result else None
    
    # Get all maindata sorted by scraped_date desc
    maindata = await db.maindata.find(
        {}, {"_id": 0}
    ).sort("scraped_date", DESCENDING).to_list(10000)
    
    # Add is_recent flag
    for record in maindata:
        record['is_recent'] = record['scraped_date'] == max_date
    
    return maindata


@api_router.get("/agents")
async def get_agents():
    # Get max scraped_date for highlighting
    max_date_result = await db.agents.aggregate([
        {"$group": {"_id": None, "max_date": {"$max": "$scraped_date"}}}
    ]).to_list(1)
    
    max_date = max_date_result[0]['max_date'] if max_date_result else None
    
    # Get all agents sorted by scraped_date desc
    agents = await db.agents.find(
        {}, {"_id": 0}
    ).sort("scraped_date", DESCENDING).to_list(10000)
    
    # Add is_recent flag
    for record in agents:
        record['is_recent'] = record['scraped_date'] == max_date
    
    return agents


@api_router.get("/proprietors")
async def get_proprietors():
    # Get max scraped_date for highlighting
    max_date_result = await db.proprietors.aggregate([
        {"$group": {"_id": None, "max_date": {"$max": "$scraped_date"}}}
    ]).to_list(1)
    
    max_date = max_date_result[0]['max_date'] if max_date_result else None
    
    # Get all proprietors sorted by scraped_date desc
    proprietors = await db.proprietors.find(
        {}, {"_id": 0}
    ).sort("scraped_date", DESCENDING).to_list(10000)
    
    # Add is_recent flag
    for record in proprietors:
        record['is_recent'] = record['scraped_date'] == max_date
    
    return proprietors


@api_router.put("/agents/{agent_id}")
async def update_agent(agent_id: str, update_data: AgentUpdate):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.agents.update_one(
        {"id": agent_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    return {"message": "Agent updated successfully"}


@api_router.put("/proprietors/{proprietor_id}")
async def update_proprietor(proprietor_id: str, update_data: ProprietorUpdate):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.proprietors.update_one(
        {"id": proprietor_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Proprietor not found")
    
    return {"message": "Proprietor updated successfully"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Create indexes on startup
@app.on_event("startup")
async def create_indexes():
    # Create indexes for better performance
    await db.maindata.create_index("opposition_number", unique=True)
    await db.maindata.create_index("scraped_date")
    await db.agents.create_index("agent_name", unique=True)
    await db.agents.create_index("scraped_date")
    await db.proprietors.create_index("proprietor_name", unique=True)
    await db.proprietors.create_index("scraped_date")