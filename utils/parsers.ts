import { debug } from "../env.js";
import Character from "../models/character";
import RawCharacter from "../models/rawCharacter";

export function parseRawInputCharacters(rawInput: String): RawCharacter[] {
    let characters: RawCharacter[] = []

    const lines = rawInput.split('\n');

    if (debug) {
        console.log("Lines");
        console.log(lines);
    }

    for (const line of lines) {
        const character = parseRawLineCharacter(line)
        if (character)
            characters.push(character)

    }
    return characters
}

function parseRawLineCharacter(line: string): RawCharacter | null {
    // name 103 ka - https://mudae.net...

    if (debug) console.log("---===### Parsing line: " + line + " ###===---");


    const cleanLine = line.trim()

    if (debug) {
        console.log("cleanLine");
        console.log(cleanLine);
    }

    if (!cleanLine) return null

    const parts = cleanLine.split(' - ')

    if (debug) {
        console.log("Parts");
        console.log(parts);
    }

    if (parts.length < 2) return null

    const nameAndKakera = parts[0].trim() // name 103 ka
    const url = parts[1].trim() // https://mudae.net...

    const dynamicPart = nameAndKakera.slice(0, -2).trim(); // name 103

    if (debug) {
        console.log("DynamicPart");
        console.log(dynamicPart);
    }

    const lastSpaceIndex = dynamicPart.lastIndexOf(' ') // 4

    if (debug) {
        console.log("LastSpaceIndex");
        console.log(lastSpaceIndex);
    }

    if (lastSpaceIndex == -1) return null

    const name = dynamicPart.substring(0, lastSpaceIndex).trim() // name
    const kakeraStr = dynamicPart.substring(lastSpaceIndex + 1) // "103"
    const kakeraValue = +kakeraStr

    const character: RawCharacter = {
        name: name,
        kakera: kakeraValue,
        imageUrl: url,
    }

    console.log("Character");
    console.log(character);


    if (debug) console.log("--==### Parsed line ###===---");

    return character
}