import QRCode from "qrcode";
import { CONTACT_EMAIL } from "./constants";

export const PIX_KEY = CONTACT_EMAIL;
const PIX_NAME = "DIGIMON DB";
const PIX_CITY = "BRASIL";

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

export function crc16(text: string) {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function pixPayload(key = PIX_KEY, name = PIX_NAME, city = PIX_CITY) {
  const body = [
    field("00", "01"),
    field("26", field("00", "br.gov.bcb.pix") + field("01", key)),
    field("52", "0000"),
    field("53", "986"),
    field("58", "BR"),
    field("59", name.slice(0, 25)),
    field("60", city.slice(0, 15)),
    field("62", field("05", "***")),
  ].join("") + "6304";
  return body + crc16(body);
}

export function qrPath(text: string) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = modules.size;
  let d = "";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { size, d };
}
