"use client"
// Region, Zone and Woreda options from the backend's area tree, for filters and pickers.
import { useEffect, useState } from "react"
import { api } from "@/lib/api/client"
import type { Area } from "@/lib/api/types"

async function load(level: Area["level"], query: Record<string, string | undefined> = {}): Promise<Area[]> {
  const res = await api<{ areas: Area[] }>("/api/v1/campaign-areas", { query: { level, ...query } })
  return res.data?.areas ?? []
}

export function useAreas(region: string, zones: string[]) {
  const [regions, setRegions] = useState<Area[]>([])
  const [zoneOptions, setZoneOptions] = useState<Area[]>([])
  const [woredaOptions, setWoredaOptions] = useState<Area[]>([])
  const zoneKey = zones.join(",")

  useEffect(() => {
    load("Region").then(setRegions).catch(() => setRegions([]))
  }, [])

  useEffect(() => {
    load("Zone", { parent: region || undefined }).then(setZoneOptions).catch(() => setZoneOptions([]))
  }, [region])

  useEffect(() => {
    const picked = zoneKey ? zoneKey.split(",") : []
    if (picked.length === 1) load("Woreda", { parent: picked[0] }).then(setWoredaOptions).catch(() => setWoredaOptions([]))
    else if (picked.length > 1)
      Promise.all(picked.map(z => load("Woreda", { parent: z })))
        .then(lists => setWoredaOptions(lists.flat()))
        .catch(() => setWoredaOptions([]))
    else load("Woreda", { region: region || undefined }).then(setWoredaOptions).catch(() => setWoredaOptions([]))
  }, [region, zoneKey])

  return { regions, zoneOptions, woredaOptions }
}
