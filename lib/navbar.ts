import { createDataReader, saveData } from "@/lib/dataStore"

export const getNavbar = createDataReader("navbar")

export const saveNavbar = (data: unknown, version: string) =>
  saveData("navbar", data, version)
