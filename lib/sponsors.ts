import { createDataReader, saveData } from "@/lib/dataStore"

export const getSponsors = createDataReader("sponsors")

export const saveSponsors = (data: unknown) => saveData("sponsors", data)
