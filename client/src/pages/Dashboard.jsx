import { AlertTriangle, CheckCircle2, Layers3, Radio } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ActivityList, Badge, Empty, ErrorState, Loading, PageHeader, Panel, Stat, Table, ViewAll } from '../components/ui'
import { useApi } from '../hooks/useApi'
import { dateLabel } from '../utils/format'

const severityColors = ['#91a8fa', '#5275ed', '#eda24a', '#e86165']
const statusColors = ['#5573e8', '#e69a4a', '#9a7bea', '#40aa85']
const incidentColumns = [
  { label: 'Incident', render: item => <Link className="table-link" to={`/incidents/${item._id}`}>{item.title}</Link> },
  { label: 'Severity', render: item => <Badge>{item.severity}</Badge> },
  { label: 'Status', render: item => <Badge>{item.status}</Badge> },
  { label: 'Updated', render: item => dateLabel(item.updatedAt) },
]
const deploymentColumns = [
  { label: 'Service', render: item => <Link className="table-link" to={`/deployments/${item._id}`}>{item.serviceName}</Link> },
  { label: 'Version', key: 'version' },
  { label: 'Environment', key: 'environment' },
  { label: 'Status', render: item => <Badge>{item.status}</Badge> },
]

export default function Dashboard() {
  const { data, loading, error, retry } = useApi('/dashboard/stats')
  return <>
    <PageHeader title="Operations overview" description="Monitor incident activity, service health, and recent deployments." />
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={retry} /> : data && <>
      <div className="stat-grid">
        <Stat icon={Layers3} label="Total incidents" value={data.totalIncidents} detail={`${data.openIncidents} open`} />
        <Stat icon={AlertTriangle} label="Critical incidents" value={data.criticalIncidents} detail="Across all statuses" tone="orange" />
        <Stat icon={CheckCircle2} label="Resolved incidents" value={data.resolvedIncidents} tone="green" />
        <Stat icon={Radio} label="Registered services" value={data.totalServices}
          detail={`${data.healthyServices} healthy · ${data.degradedServices} degraded · ${data.downServices} down`} tone="purple" />
      </div>
      <div className="chart-grid">
        <Panel title="Incident severity" description="Incidents by severity level">
          {data.totalIncidents ? <div className="chart-body" role="img" aria-label={data.severity.map(row => `${row.name}: ${row.count}`).join(', ')}>
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <BarChart data={data.severity} margin={{ top: 10, right: 10, bottom: 0, left: -20 }} barSize={38}>
                <CartesianGrid vertical={false} stroke="#e9edf4" strokeDasharray="3 3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#65728a', fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#65728a', fontSize: 12 }} />
                <Tooltip cursor={{ fill: '#f2f5fc' }} />
                <Bar dataKey="count" name="Incidents" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {data.severity.map((entry, index) => <Cell key={entry.name} fill={severityColors[index]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div> : <Empty message="No incidents to chart." />}
        </Panel>
        <Panel title="Incident status" description="Current stage of every incident">
          {data.totalIncidents ? <div className="status-chart">
            <div className="donut" aria-hidden="true">
              <ResponsiveContainer width="100%" height={172}>
                <PieChart><Tooltip /><Pie data={data.status} dataKey="count" nameKey="name" innerRadius="66%" outerRadius="89%"
                  paddingAngle={3} stroke="none" isAnimationActive={false}>
                  {data.status.map((entry, index) => <Cell key={entry.name} fill={statusColors[index]} />)}
                </Pie></PieChart>
              </ResponsiveContainer>
              <div><strong>{data.totalIncidents}</strong><span>Incidents</span></div>
            </div>
            <ul className="chart-legend">{data.status.map((entry, index) => <li key={entry.name}>
              <i style={{ background: statusColors[index] }} /> <span>{entry.name}</span><strong>{entry.count}</strong>
            </li>)}</ul>
          </div> : <Empty message="No incidents to chart." />}
        </Panel>
      </div>
      <div className="overview-grid">
        <Panel title="Recent incidents" action={<ViewAll to="/incidents">All incidents</ViewAll>}>
          <Table columns={incidentColumns} items={data.recentIncidents} empty="No incidents recorded." />
        </Panel>
        <Panel title="Recent activity" action={<ViewAll to="/activity">Activity log</ViewAll>}>
          <ActivityList items={data.recentActivity} />
        </Panel>
      </div>
      <Panel title="Recent deployments" description="Demonstration deployment records"
        action={<ViewAll to="/deployments">All deployments</ViewAll>}>
        <Table columns={deploymentColumns} items={data.recentDeployments} empty="No deployment records." />
      </Panel>
    </>}
  </>
}
