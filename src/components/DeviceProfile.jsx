import { DEVICE_PROFILE } from '../lib/device'

const FACTS = [
  { label: 'Model', value: DEVICE_PROFILE.model },
  { label: 'Chipset', value: DEVICE_PROFILE.chipset },
  { label: 'CPU', value: DEVICE_PROFILE.cpu },
  { label: 'GPU', value: DEVICE_PROFILE.gpu },
  { label: 'Android', value: DEVICE_PROFILE.os },
  { label: 'Build', value: DEVICE_PROFILE.build },
  { label: 'Build date', value: DEVICE_PROFILE.buildDate },
  { label: 'Security patch', value: DEVICE_PROFILE.securityPatch },
  { label: 'Kernel', value: DEVICE_PROFILE.kernel },
  { label: 'Display', value: DEVICE_PROFILE.display },
  { label: 'Storage', value: DEVICE_PROFILE.storage },
  { label: 'Battery', value: DEVICE_PROFILE.battery },
]

export default function DeviceProfile() {
  return (
    <section className="panel" aria-labelledby="profile-title">
      <header className="panel__head">
        <div>
          <p className="eyebrow">Device profile</p>
          <h2 className="panel__title panel__title--small" id="profile-title">
            {DEVICE_PROFILE.name}
          </h2>
          <p className="panel__desc">Handset and firmware details captured read-only over ADB for the phone running this API.</p>
        </div>
        <span className="profile-note">ADB snapshot · static</span>
      </header>

      <dl className="profile-grid">
        {FACTS.map((fact) => (
          <div className="profile-item" key={fact.label}>
            <dt className="eyebrow">{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
