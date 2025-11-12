import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Upload, Database, Users, Building2, FileSpreadsheet, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import FileUpload from './FileUpload';
import MainDataTable from './MainDataTable';
import AgentTable from './AgentTable';
import ProprietorTable from './ProprietorTable';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('maindata');
  const [stats, setStats] = useState({
    maindata: 0,
    agents: 0,
    proprietors: 0
  });
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    try {
      setLoading(true);
      const [mainDataRes, agentsRes, proprietorsRes] = await Promise.all([
        axios.get(`${API}/maindata`),
        axios.get(`${API}/agents`),
        axios.get(`${API}/proprietors`)
      ]);
      
      setStats({
        maindata: mainDataRes.data.length,
        agents: agentsRes.data.length,
        proprietors: proprietorsRes.data.length
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      toast.error('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSuccess = (result) => {
    toast.success(
      `CSV processed successfully! ${result.records_processed} records, ${result.agents_updated} agents, ${result.proprietors_updated} proprietors updated.`
    );
    loadStats(); // Refresh stats after upload
  };

  useEffect(() => {
    loadStats();
  }, []);

  const StatCard = ({ title, value, icon: Icon, description, gradient }) => (
    <Card className={`card-hover glass ${gradient}`} data-testid={`stat-card-${title.toLowerCase()}`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-gray-700">{title}</CardTitle>
        <Icon className="h-5 w-5 text-gray-600" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold gradient-text">
          {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : value.toLocaleString()}
        </div>
        <p className="text-xs text-gray-500 mt-1">{description}</p>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 fade-in">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-4 py-8">
          <h1 className="text-4xl sm:text-5xl font-bold gradient-text" data-testid="dashboard-title">
            Data Scraper Dashboard
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Monitor and manage your scraped data with real-time insights and CRM capabilities
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <StatCard
            title="Main Data Records"
            value={stats.maindata}
            icon={Database}
            description="Total opposition records"
            gradient="bg-gradient-to-br from-blue-50 to-indigo-100"
          />
          <StatCard
            title="Unique Agents"
            value={stats.agents}
            icon={Users}
            description="Merged agent entities"
            gradient="bg-gradient-to-br from-green-50 to-emerald-100"
          />
          <StatCard
            title="Proprietors"
            value={stats.proprietors}
            icon={Building2}
            description="Unique proprietor entities"
            gradient="bg-gradient-to-br from-purple-50 to-violet-100"
          />
        </div>

        {/* File Upload Section */}
        <Card className="glass card-hover" data-testid="upload-section">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              CSV Data Upload
            </CardTitle>
            <CardDescription>
              Upload your maindata.csv file to process and update the dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FileUpload onUploadSuccess={handleUploadSuccess} />
          </CardContent>
        </Card>

        {/* Data Tables */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 glass" data-testid="data-tabs">
            <TabsTrigger 
              value="maindata" 
              className="flex items-center gap-2 btn-hover"
              data-testid="maindata-tab"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Main Data
            </TabsTrigger>
            <TabsTrigger 
              value="agents" 
              className="flex items-center gap-2 btn-hover"
              data-testid="agents-tab"
            >
              <Users className="h-4 w-4" />
              Agents
            </TabsTrigger>
            <TabsTrigger 
              value="proprietors" 
              className="flex items-center gap-2 btn-hover"
              data-testid="proprietors-tab"
            >
              <Building2 className="h-4 w-4" />
              Proprietors
            </TabsTrigger>
          </TabsList>

          <TabsContent value="maindata" className="mt-6">
            <Card className="glass">
              <CardHeader>
                <CardTitle>Main Data Records</CardTitle>
                <CardDescription>
                  All scraped opposition data. Recent entries (latest scraped_date) are highlighted in green.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MainDataTable />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="agents" className="mt-6">
            <Card className="glass">
              <CardHeader>
                <CardTitle>Agent Management</CardTitle>
                <CardDescription>
                  Manage agent information with CRM capabilities. Recent agents are highlighted.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AgentTable />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="proprietors" className="mt-6">
            <Card className="glass">
              <CardHeader>
                <CardTitle>Proprietor Management</CardTitle>
                <CardDescription>
                  Manage proprietor information with CRM capabilities. Recent proprietors are highlighted.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProprietorTable />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Dashboard;