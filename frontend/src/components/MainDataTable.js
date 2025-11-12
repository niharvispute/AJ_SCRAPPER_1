import React, { useState, useEffect } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Search, Download, Filter, RefreshCw, Eye } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MainDataTable = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(50);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/maindata`);
      setData(response.data);
    } catch (error) {
      console.error('Error loading main data:', error);
      toast.error('Failed to load main data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter data based on search term
  const filteredData = data.filter(item =>
    Object.values(item).some(value =>
      value?.toString().toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage);

  const handleRefresh = () => {
    loadData();
    toast.success('Data refreshed');
  };

  const exportToCSV = () => {
    const headers = [
      'Opposition Number', 'Application Ref Number', 'Class', 'Proprietor Code',
      'Proprietor Name', 'Proprietor Address', 'Agent Code', 'Agent Name',
      'Agent Address', 'Jurisdiction State', 'Jurisdiction District',
      'Opponent Code', 'Opponent Name', 'Opponent Address',
      'Opponent Agent Name', 'Opponent Agent Address', 'Scraped Date'
    ];
    
    const csvContent = [
      headers.join(','),
      ...filteredData.map(row => [
        row.opposition_number, row.application_ref_number, row.class_field,
        row.proprietor_code, row.proprietor_name, row.proprietor_address,
        row.agent_code, row.agent_name, row.agent_address,
        row.jurisdiction_state, row.jurisdiction_district,
        row.opponent_code, row.opponent_name, row.opponent_address,
        row.opponent_agent_name, row.opponent_agent_address, row.scraped_date
      ].map(field => `"${field || ''}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maindata_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    toast.success('Data exported to CSV');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12" data-testid="loading-maindata">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading main data...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search all fields..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-10 input-focus"
            data-testid="maindata-search"
          />
        </div>
        
        <div className="flex gap-2">
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            className="btn-hover"
            data-testid="refresh-maindata-btn"
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          <Button
            onClick={exportToCSV}
            variant="outline"
            size="sm"
            className="btn-hover"
            data-testid="export-maindata-btn"
          >
            <Download className="h-4 w-4 mr-1" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <span data-testid="total-records">Total: {data.length} records</span>
        <span data-testid="filtered-records">Filtered: {filteredData.length} records</span>
        <span data-testid="recent-records">
          Recent: {data.filter(item => item.is_recent).length} records
        </span>
      </div>

      {/* Table */}
      <div className="rounded-lg border glass overflow-hidden">
        <div className="overflow-x-auto table-container">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/50">
                <TableHead className="font-semibold">Opposition No.</TableHead>
                <TableHead className="font-semibold">App Ref No.</TableHead>
                <TableHead className="font-semibold">Class</TableHead>
                <TableHead className="font-semibold">Proprietor</TableHead>
                <TableHead className="font-semibold">Agent</TableHead>
                <TableHead className="font-semibold">Opponent</TableHead>
                <TableHead className="font-semibold">Jurisdiction</TableHead>
                <TableHead className="font-semibold">Scraped Date</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((item, index) => (
                <TableRow
                  key={item.opposition_number}
                  className={`table-row ${
                    item.is_recent ? 'recent-row' : ''
                  }`}
                  data-testid={`maindata-row-${index}`}
                >
                  <TableCell className="font-medium">
                    {item.opposition_number}
                  </TableCell>
                  <TableCell>{item.application_ref_number}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{item.class_field}</Badge>
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    <div className="space-y-1">
                      <div className="font-medium">{item.proprietor_name}</div>
                      <div className="text-xs text-gray-500 truncate">
                        Code: {item.proprietor_code}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    <div className="space-y-1">
                      <div className="font-medium">{item.agent_name}</div>
                      <div className="text-xs text-gray-500 truncate">
                        Code: {item.agent_code}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    <div className="space-y-1">
                      <div className="font-medium">{item.opponent_name}</div>
                      <div className="text-xs text-gray-500 truncate">
                        Code: {item.opponent_code}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="text-sm">{item.jurisdiction_state}</div>
                      <div className="text-xs text-gray-500">
                        {item.jurisdiction_district}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.is_recent ? 'default' : 'secondary'}>
                      {item.scraped_date}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {item.is_recent ? (
                      <Badge className="status-success text-white">
                        Recent
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        Processed
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between" data-testid="maindata-pagination">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredData.length)} of {filteredData.length} records
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              variant="outline"
              size="sm"
              className="btn-hover"
              data-testid="prev-page-btn"
            >
              Previous
            </Button>
            <span className="flex items-center px-3 py-1 text-sm">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              variant="outline"
              size="sm"
              className="btn-hover"
              data-testid="next-page-btn"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MainDataTable;