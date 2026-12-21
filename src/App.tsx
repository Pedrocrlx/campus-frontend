import { Card, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card'

const devices = [
  { id: 'macbook-pro', category: 'Laptop', name: 'Apple MacBook Pro M2', details: '16 GB RAM · 512 GB SSD' },
  { id: 'canon-r50', category: 'Camera', name: 'Canon EOS R50', details: 'Mirrorless camera · 18–45 mm lens kit' },
  { id: 'galaxy-tab', category: 'Tablet', name: 'Samsung Galaxy Tab S9', details: '128 GB storage · Wi-Fi · Stylus included' },
  { id: 'sony-headphones', category: 'Headphones', name: 'Sony WH-1000XM5', details: 'Bluetooth · Noise cancelling' },
]

export default function App() {
  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">
            IT
          </span>
          <span className="font-semibold">Campus IT</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Devices catalog</h1>
        <p className="mt-3 text-muted-foreground">Browse devices</p>
        <ul role="list" className="mt-8 grid gap-4 sm:grid-cols-2">
          {devices.map((device) => (
            <li key={device.id}>
              <Card className="h-full">
                <CardHeader>
                  <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {device.category}
                  </span>
                  <CardTitle>{device.name}</CardTitle>
                  <CardDescription>{device.details}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}
