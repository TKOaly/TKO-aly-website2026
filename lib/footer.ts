import { createDataReader, saveData } from "@/lib/dataStore"

export const getFooter = createDataReader("footer")

export const saveFooter = (data: unknown) => saveData("footer", data)
