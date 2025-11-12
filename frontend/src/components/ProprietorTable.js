import React, { useState, useEffect } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Search, Download, RefreshCw, Save, Phone, FileText, Target } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProprietorTable = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(50);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [savingId, setSavingId] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/proprietors`);
      setData(response.data);
    } catch (error) {
      console.error('Error loading proprietors:', error);
      toast.error('Failed to load proprietors data');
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

  const handleEdit = (proprietor) => {
    setEditingId(proprietor.id);
    setEditData({
      phone_number: proprietor.phone_number || '',
      notes: proprietor.notes || '',
      lead: proprietor.lead || ''
    });
  };

  const handleSave = async (proprietorId) => {
    try {
      setSavingId(proprietorId);
      
      // Validate phone number
      if (editData.phone_number && !/^[\d\s\-\+\(\)]+$/.test(editData.phone_number)) {
        toast.error('Please enter a valid phone number');
        return;
      }

      await axios.put(`${API}/proprietors/${proprietorId}`, editData);
      
      // Update local data
      setData(prevData =>
        prevData.map(proprietor =>
          proprietor.id === proprietorId
            ? { ...proprietor, ...editData }
            : proprietor
        )
      );
      
      setEditingId(null);
      setEditData({});
      toast.success('Proprietor updated successfully');
    } catch (error) {
      console.error('Error updating proprietor:', error);
      toast.error('Failed to update proprietor');
    } finally {
      setSavingId(null);
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditData({});
  };

  const handleRefresh = () => {
    loadData();
    toast.success('Data refreshed');
  };

  const exportToCSV = () => {
    const headers = [
      'Proprietor Code', 'Proprietor Name', 'Proprietor Address', 'Phone Number',
      'Notes', 'Lead', 'First Scraped Date'
    ];
    
    const csvContent = [
      headers.join(','),
      ...filteredData.map(row => [
        row.proprietor_code, row.proprietor_name, row.proprietor_address,
        row.phone_number, row.notes, row.lead, row.scraped_date
      ].map(field => `"${field || ''}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proprietors_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    toast.success('Proprietors data exported to CSV');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12" data-testid="loading-proprietors">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading proprietors...</span>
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
            placeholder="Search proprietors..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-10 input-focus"
            data-testid="proprietors-search"
          />
        </div>
        
        <div className="flex gap-2">
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            className="btn-hover"
            data-testid="refresh-proprietors-btn"
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          <Button
            onClick={exportToCSV}
            variant="outline"
            size="sm"
            className="btn-hover"
            data-testid="export-proprietors-btn"
          >
            <Download className="h-4 w-4 mr-1" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <span data-testid="total-proprietors">Total: {data.length} proprietors</span>
        <span data-testid="filtered-proprietors">Filtered: {filteredData.length} proprietors</span>
        <span data-testid="recent-proprietors">
          Recent: {data.filter(item => item.is_recent).length} proprietors
        </span>
      </div>

      {/* Table */}
      <div className="rounded-lg border glass overflow-hidden">
        <div className="overflow-x-auto table-container">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/50">
                <TableHead className="font-semibold">Sr</TableHead>
                <TableHead className="font-semibold">Proprietor Code</TableHead>
                <TableHead className="font-semibold">Proprietor Name</TableHead>
                <TableHead className="font-semibold">Address</TableHead>
                <TableHead className="font-semibold">
                  <Phone className="inline h-4 w-4 mr-1" />
                  Phone
                </TableHead>
                <TableHead className="font-semibold">
                  <FileText className="inline h-4 w-4 mr-1" />
                  Notes
                </TableHead>
                <TableHead className="font-semibold">
                  <Target className="inline h-4 w-4 mr-1" />
                  Lead
                </TableHead>
                <TableHead className="font-semibold">First Seen</TableHead>
                <TableHead className="font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((item, index) => (
                <TableRow
                  key={item.id}
                  className={`table-row ${
                    item.is_recent ? 'recent-row' : ''
                  }`}
                  data-testid={`proprietor-row-${index}`}
                >
                  <TableCell className="font-medium">
                    {startIndex + index + 1}
                  </TableCell>
                  <TableCell>{item.proprietor_code}</TableCell>
                  <TableCell className="font-medium max-w-xs truncate">
                    {item.proprietor_name}
                    {item.is_recent && (
                      <Badge className="ml-2 status-success text-white text-xs">
                        New
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    {item.proprietor_address}
                  </TableCell>
                  
                  {/* Editable Fields */}
                  <TableCell>
                    {editingId === item.id ? (
                      <Input
                        value={editData.phone_number}
                        onChange={(e) => setEditData(prev => ({
                          ...prev,
                          phone_number: e.target.value
                        }))}
                        placeholder="Phone number"
                        className="w-32 input-focus"
                        data-testid={`phone-input-${index}`}
                      />
                    ) : (
                      <span className="text-sm">{item.phone_number || '-'}</span>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    {editingId === item.id ? (
                      <Input
                        value={editData.notes}
                        onChange={(e) => setEditData(prev => ({
                          ...prev,
                          notes: e.target.value
                        }))}
                        placeholder="Notes"
                        className="w-40 input-focus"
                        data-testid={`notes-input-${index}`}
                      />
                    ) : (
                      <span className="text-sm max-w-xs truncate block">
                        {item.notes || '-'}
                      </span>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    {editingId === item.id ? (
                      <Input
                        value={editData.lead}
                        onChange={(e) => setEditData(prev => ({
                          ...prev,
                          lead: e.target.value
                        }))}
                        placeholder="Lead status"
                        className="w-32 input-focus"
                        data-testid={`lead-input-${index}`}
                      />
                    ) : (
                      <span className="text-sm">{item.lead || '-'}</span>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    <Badge variant={item.is_recent ? 'default' : 'secondary'}>
                      {item.scraped_date}
                    </Badge>
                  </TableCell>
                  
                  <TableCell>
                    {editingId === item.id ? (
                      <div className="flex gap-1">
                        <Button
                          onClick={() => handleSave(item.id)}
                          disabled={savingId === item.id}
                          size="sm"
                          className="btn-hover"
                          data-testid={`save-btn-${index}`}
                        >
                          {savingId === item.id ? (
                            <RefreshCw className="h-3 w-3 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          onClick={handleCancel}
                          variant="outline"
                          size="sm"
                          className="btn-hover"
                          data-testid={`cancel-btn-${index}`}
                        >
                          ✕
                        </Button>
                      </div>
                    ) : (
                      <Button
                        onClick={() => handleEdit(item)}
                        variant="outline"
                        size="sm"
                        className="btn-hover"
                        data-testid={`edit-btn-${index}`}
                      >
                        Edit
                      </Button>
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
        <div className="flex items-center justify-between" data-testid="proprietors-pagination">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredData.length)} of {filteredData.length} proprietors
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              variant="outline"
              size="sm"
              className="btn-hover"
              data-testid="prev-page-proprietors-btn"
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
              data-testid="next-page-proprietors-btn"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProprietorTable;