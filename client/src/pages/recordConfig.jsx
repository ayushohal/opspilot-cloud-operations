import { Link } from 'react-router-dom'
import { Badge } from '../components/ui'
import { currency, dateLabel } from '../utils/format'

const severities = ['Low', 'Medium', 'High', 'Critical']
const incidentStatuses = ['Open', 'Investigating', 'Monitoring', 'Resolved']
const environments = ['Development', 'Staging', 'Production']
const serviceStatuses = ['Healthy', 'Degraded', 'Down']
const deploymentStatuses = ['Successful', 'Failed', 'In Progress']
const resourceTypes = ['Virtual machine', 'Storage bucket', 'Database', 'Network']
const resourceStatuses = ['Running', 'Stopped', 'Available']
const stateColumn = (key, label) => ({ label, render: record => <Badge>{record[key]}</Badge> })
const timeColumn = (key, label) => ({ label, render: record => dateLabel(record[key]) })
const plain = (key, label) => ({ key, label })
const recordLink = (section, key, label) => ({
  label, render: record => <Link className="table-link" to={`/${section}/${record._id}`}>{record[key]}</Link>,
})
const field = (name, label, options = {}) => ({ name, label, ...options })

export const recordConfig = {
  incidents: {
    title: 'Incidents', singular: 'incident', key: 'title', description: 'Triage incidents, assign owners, and track resolutions.',
    roles: ['admin', 'engineer'], editable: true,
    filters: { status: incidentStatuses, severity: severities },
    columns: [recordLink('incidents', 'title', 'Incident'), stateColumn('severity', 'Severity'), stateColumn('status', 'Status'),
      plain('serviceName', 'Service'), plain('assignedName', 'Assignee'), timeColumn('updatedAt', 'Updated')],
    fields: [
      field('title', 'Title', { required: true, max: 160 }), field('description', 'Description', { type: 'textarea', required: true, max: 4000 }),
      field('severity', 'Severity', { options: severities, initial: 'Medium' }),
      field('status', 'Status', { options: incidentStatuses, initial: 'Open' }),
      field('serviceId', 'Related service', { relation: 'services', display: 'serviceName' }),
      field('assignedTo', 'Assigned engineer', { relation: 'people', display: 'assignedName' }),
      field('resolutionNotes', 'Resolution notes', { type: 'textarea', max: 4000 }),
    ],
  },
  services: {
    title: 'Services', singular: 'service', key: 'name', description: 'Manage registered services and see their current health.',
    roles: ['admin'], editable: true,
    filters: { environment: environments, status: serviceStatuses },
    columns: [recordLink('services', 'name', 'Service'), plain('environment', 'Environment'), stateColumn('status', 'Status'),
      plain('owner', 'Owner'), timeColumn('updatedAt', 'Updated')],
    fields: [
      field('name', 'Name', { required: true }), field('description', 'Description', { type: 'textarea', required: true, max: 4000 }),
      field('environment', 'Environment', { options: environments }), field('status', 'Status', { options: serviceStatuses }),
      field('owner', 'Owner or team', { required: true }), field('endpoint', 'Service URL', { type: 'url', max: 500 }),
    ],
  },
  deployments: {
    title: 'Deployments', singular: 'deployment', key: 'serviceName',
    description: 'Review demonstration deployment records by service and environment.', roles: ['admin'],
    filters: { environment: environments, status: deploymentStatuses },
    columns: [recordLink('deployments', 'serviceName', 'Service'), plain('version', 'Version'), plain('environment', 'Environment'),
      stateColumn('status', 'Status'), plain('deployedBy', 'Deployed by'), timeColumn('deployedAt', 'Deployed')],
    fields: [
      field('serviceId', 'Service', { relation: 'services', display: 'serviceName', required: true }),
      field('environment', 'Environment', { options: environments }), field('version', 'Version', { required: true, max: 80 }),
      field('status', 'Status', { options: deploymentStatuses }), field('description', 'Description', { type: 'textarea', max: 2000 }),
    ],
    extra: [{ label: 'Deployed by', key: 'deployedBy' }, { label: 'Deployed', key: 'deployedAt', format: dateLabel }],
  },
  resources: {
    title: 'Resource inventory', singular: 'resource', key: 'name',
    description: 'Explore simulated cloud resources and estimated monthly costs for the demo workspace.', roles: ['admin'],
    filters: { type: resourceTypes, environment: environments },
    columns: [recordLink('resources', 'name', 'Resource'), plain('type', 'Type'), plain('environment', 'Environment'),
      plain('region', 'Region'), stateColumn('status', 'Status'),
      { label: 'Simulated monthly cost', render: record => currency(record.monthlyCost) }],
    fields: [
      field('name', 'Name', { required: true }), field('type', 'Type', { options: resourceTypes }),
      field('environment', 'Environment', { options: environments }), field('region', 'Region', { required: true, max: 80 }),
      field('status', 'Status', { options: resourceStatuses }), field('monthlyCost', 'Simulated monthly cost (USD)', { type: 'number', required: true, format: currency }),
    ],
  },
  activity: {
    title: 'Activity log', description: 'Review account, incident, service, and deployment activity.', roles: [],
    filters: { entityType: ['user', 'incident', 'service', 'deployment', 'resource'] },
    columns: [plain('action', 'Action'), plain('actorName', 'Actor'), plain('entityName', 'Entity'),
      plain('entityType', 'Type'), timeColumn('createdAt', 'Time')],
  },
}
