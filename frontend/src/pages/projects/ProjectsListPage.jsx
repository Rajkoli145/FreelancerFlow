import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Briefcase, CheckCircle, Clock, Loader } from 'lucide-react';
import NeuButton from '../../components/ui/NeuButton';
import NeuInput from '../../components/ui/NeuInput';
import StatCard from '../../components/ui/StatCard';
import PageHeader from '../../components/ui/PageHeader';
import ProjectRow from '../../components/projects/ProjectRow';
import Pagination from '../../components/ui/Pagination';
import { getProjects, getProjectStats } from '../../api/projectApi';
import { getClients } from '../../api/clientApi';
import '../../styles/global/neumorphism.css';

const ProjectsListPage = () => {
  const navigate = useNavigate();
  
  // State
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    hoursThisMonth: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [clients, setClients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;

  // Fetch projects
  const fetchProjects = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        ...(searchQuery && { search: searchQuery }),
        ...(selectedClient && { client: selectedClient }),
        ...(selectedStatus && { status: selectedStatus }),
      };

      const response = await getProjects(params);

      // Backend returns { success: true, data: [...], total, totalPages }
      const projectList = response.data || [];
      setProjects(Array.isArray(projectList) ? projectList : []);
      setTotalPages(response.totalPages || 1);
      setTotalItems(response.total || projectList.length);
    } catch (err) {
      console.error('Error fetching projects:', err);
      setError(err.message || err.error || 'Failed to load projects');
      setProjects([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  };

  // Fetch stats
  const fetchStats = async () => {
    try {
      const response = await getProjectStats();
      setStats(response);
    } catch (err) {
      console.error('Error fetching stats:', err);
      setStats({ total: 0, active: 0, hoursThisMonth: 0 });
    }
  };

  // Load clients for the filter dropdown
  useEffect(() => {
    const fetchClients = async () => {
      try {
        const response = await getClients();
        setClients(response.data || []);
      } catch (err) {
        console.error('Error fetching clients:', err);
        setClients([]);
      }
    };
    fetchClients();
  }, []);

  // Fetch data on mount and when filters change
  useEffect(() => {
    fetchProjects();
  }, [currentPage, searchQuery, selectedClient, selectedStatus]);

  useEffect(() => {
    fetchStats();
  }, []);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedClient, selectedStatus]);

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  // Filtering (search/client/status) is applied by the API; render as returned.
  const filteredProjects = projects;

  return (
    <div className="neu-container space-y-6">
      {/* Page Header */}
      <PageHeader 
        title="Projects"
        subtitle="Manage and track your client work"
        actionLabel="Add New Project"
        actionIcon={Plus}
        onActionClick={() => navigate('/projects/new')}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
          icon={Briefcase}
          title="Total Projects"
          value={stats.total ?? 0}
          iconBg="#4A5FFF"
        />
        
        <StatCard 
          icon={CheckCircle}
          title="Active Projects"
          value={stats.active ?? 0}
          iconBg="#22c55e"
        />
        
        <StatCard 
          icon={Clock}
          title="Hours This Month"
          value={`${stats.hoursThisMonth ?? 0} h`}
          iconBg="#4A5FFF"
        />
      </div>

      {/* Filters Section */}
      <div className="neu-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <NeuInput
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={handleSearch}
            icon={Search}
          />

          {/* Client Filter */}
          <select
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="neu-input"
          >
            <option value="">All Clients</option>
            {clients.map((client) => (
              <option key={client._id} value={client._id}>{client.name}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="neu-input"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Projects Table */}
      <div className="neu-card overflow-hidden">
        {error && (
          <div className="p-4 neu-card-inset mb-4">
            <p className="text-sm" style={{ color: 'var(--neu-warning)' }}>
              ⚠️ {error}
            </p>
          </div>
        )}
        
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader className="w-8 h-8 animate-spin" style={{ color: 'var(--neu-primary)' }} />
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-12 h-12 neu-text-light mx-auto mb-3" />
            <h3 className="text-lg font-medium neu-heading mb-1">No projects found</h3>
            <p className="neu-text-light">
              {searchQuery || selectedClient || selectedStatus
                ? 'Try adjusting your filters'
                : 'Get started by creating your first project'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="neu-card-inset border-b" style={{ borderColor: 'var(--neu-dark)' }}>
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold neu-text-light uppercase tracking-wider">
                      Project Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold neu-text-light uppercase tracking-wider">
                      Client
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold neu-text-light uppercase tracking-wider">
                      Hours
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold neu-text-light uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold neu-text-light uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--neu-dark)' }}>
                  {filteredProjects.map((project) => (
                    <ProjectRow key={project.id || project._id} project={project} />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                itemsPerPage={itemsPerPage}
                totalItems={totalItems}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ProjectsListPage;
