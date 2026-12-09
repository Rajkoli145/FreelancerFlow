import { Cta } from '../sections/Cta'
import { Hero } from '../sections/Hero'
import { Metrics } from '../sections/Metrics'
import { Pillars } from '../sections/Pillars'

export function Home() {
  return (
    <>
      <Hero />
      <Pillars />
      <Metrics />
      <Cta />
    </>
  )
}
