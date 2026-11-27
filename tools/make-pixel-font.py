"""Build the splash screen's original, dependency-free TrueType pixel font."""
from pathlib import Path
from struct import pack


PATTERNS = {
    "A": [14, 17, 17, 31, 17, 17, 17], "B": [30, 17, 17, 30, 17, 17, 30],
    "C": [14, 17, 16, 16, 16, 17, 14], "D": [30, 17, 17, 17, 17, 17, 30],
    "E": [31, 16, 16, 30, 16, 16, 31], "F": [31, 16, 16, 30, 16, 16, 16],
    "G": [14, 17, 16, 23, 17, 17, 14], "H": [17, 17, 17, 31, 17, 17, 17],
    "I": [14, 4, 4, 4, 4, 4, 14], "J": [7, 2, 2, 2, 2, 18, 12],
    "K": [17, 18, 20, 24, 20, 18, 17], "L": [16, 16, 16, 16, 16, 16, 31],
    "M": [17, 27, 21, 21, 17, 17, 17], "N": [17, 25, 21, 19, 17, 17, 17],
    "O": [14, 17, 17, 17, 17, 17, 14], "P": [30, 17, 17, 30, 16, 16, 16],
    "Q": [14, 17, 17, 17, 21, 18, 13], "R": [30, 17, 17, 30, 20, 18, 17],
    "S": [15, 16, 16, 14, 1, 1, 30], "T": [31, 4, 4, 4, 4, 4, 4],
    "U": [17, 17, 17, 17, 17, 17, 14], "V": [17, 17, 17, 17, 17, 10, 4],
    "W": [17, 17, 17, 21, 21, 27, 17], "X": [17, 17, 10, 4, 10, 17, 17],
    "Y": [17, 17, 10, 4, 4, 4, 4], "Z": [31, 1, 2, 4, 8, 16, 31],
    "a": [0, 0, 14, 1, 15, 17, 15], "b": [16, 16, 22, 25, 17, 17, 30],
    "c": [0, 0, 14, 17, 16, 17, 14], "d": [1, 1, 13, 19, 17, 17, 15],
    "e": [0, 0, 14, 17, 31, 16, 14], "f": [6, 9, 8, 28, 8, 8, 8],
    "g": [0, 0, 15, 17, 15, 1, 14], "h": [16, 16, 22, 25, 17, 17, 17],
    "i": [4, 0, 12, 4, 4, 4, 14], "j": [2, 0, 6, 2, 2, 18, 12],
    "k": [16, 16, 18, 20, 24, 20, 18], "l": [12, 4, 4, 4, 4, 4, 14],
    "m": [0, 0, 26, 21, 21, 17, 17], "n": [0, 0, 22, 25, 17, 17, 17],
    "o": [0, 0, 14, 17, 17, 17, 14], "p": [0, 0, 30, 17, 30, 16, 16],
    "q": [0, 0, 15, 17, 15, 1, 1], "r": [0, 0, 22, 25, 16, 16, 16],
    "s": [0, 0, 15, 16, 14, 1, 30], "t": [8, 8, 28, 8, 8, 9, 6],
    "u": [0, 0, 17, 17, 17, 19, 13], "v": [0, 0, 17, 17, 17, 10, 4],
    "w": [0, 0, 17, 17, 21, 21, 10], "x": [0, 0, 17, 10, 4, 10, 17],
    "y": [0, 0, 17, 17, 15, 1, 14], "z": [0, 0, 31, 2, 4, 8, 31],
    "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14],
    "2": [14, 17, 1, 6, 8, 16, 31], "3": [30, 1, 1, 14, 1, 1, 30],
    "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 16, 30, 1, 1, 30],
    "6": [14, 16, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8],
    "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 1, 14],
    " ": [0]*7, ".": [0, 0, 0, 0, 0, 0, 4], ",": [0, 0, 0, 0, 0, 4, 8],
    ":": [0, 0, 4, 0, 4, 0, 0], "·": [0, 0, 0, 4, 0, 0, 0],
    "-": [0, 0, 0, 14, 0, 0, 0], "_": [0, 0, 0, 0, 0, 0, 31],
    "/": [1, 1, 2, 4, 8, 16, 16], "+": [0, 4, 4, 31, 4, 4, 0],
    "'": [4, 4, 8, 0, 0, 0, 0], "’": [4, 4, 8, 0, 0, 0, 0],
    "?": [14, 17, 1, 6, 4, 0, 4], "!": [4, 4, 4, 4, 4, 0, 4],
    "←": [0, 4, 8, 31, 8, 4, 0], "→": [0, 4, 2, 31, 2, 4, 0],
    "↑": [4, 14, 21, 4, 4, 4, 0], "↓": [0, 4, 4, 4, 21, 14, 4],
}


def padded(data):
    return data + bytes(-len(data) % 4)


def checksum(data):
    data = padded(data)
    return sum(int.from_bytes(data[i:i+4], "big") for i in range(0, len(data), 4)) & 0xffffffff


def glyph(rows):
    points = []
    for row, bits in enumerate(rows):
        y = (6 - row) * 100
        column = 0
        while column < 5:
            if not bits & (16 >> column):
                column += 1
                continue
            start = column * 100
            while column < 5 and bits & (16 >> column):
                column += 1
            end = column * 100
            points.extend([(start, y), (start, y+100), (end, y+100), (end, y)])
    if not points:
        return b"", 0
    contours = len(points) // 4
    data = pack(">5h", contours, min(x for x, _ in points), min(y for _, y in points),
                max(x for x, _ in points), max(y for _, y in points))
    data += b"".join(pack(">H", end) for end in range(3, len(points), 4))
    data += pack(">H", 0) + b"\1" * len(points)
    for axis in (0, 1):
        previous = 0
        for point in points:
            data += pack(">h", point[axis]-previous)
            previous = point[axis]
    return data, min(x for x, _ in points)


def build():
    letters = sorted(PATTERNS)
    glyph_data = b""
    locations = []
    metrics = b""
    for letter in ["?"] + letters:
        locations.append(len(glyph_data))
        data, left = glyph(PATTERNS[letter])
        glyph_data += padded(data)
        metrics += pack(">Hh", 600, left)
    locations.append(len(glyph_data))
    glyph_count = len(letters) + 1
    codes = [ord(letter) for letter in letters] + [65535]
    segments = len(codes)
    power = 1 << (segments.bit_length()-1)
    cmap = pack(">7H", 4, 16+segments*8, 0, segments*2, power*2, power.bit_length()-1, 2*(segments-power))
    cmap += pack(f">{segments}H", *codes) + b"\0\0" + pack(f">{segments}H", *codes)
    cmap += pack(f">{segments}H", *((i+1-code)&65535 for i, code in enumerate(codes[:-1])), 1)
    cmap += bytes(2*segments)

    names = {1:"Deadfall Pixel", 2:"Regular", 3:"DeadfallPixel-Regular:1.0",
             4:"Deadfall Pixel Regular", 5:"Version 1.0", 6:"DeadfallPixel-Regular"}
    name_records = b""
    name_data = b""
    for key, value in names.items():
        encoded = value.encode("utf-16-be")
        name_records += pack(">6H", 3, 1, 0x409, key, len(encoded), len(name_data))
        name_data += encoded

    tables = {
        "OS/2": pack(">Hh3H11h", 0, 600, 400, 5, 0, 650, 600, 0, 70, 650, 600, 0, 350, 50, 260, 0)
                + bytes(10) + pack(">4I4s3H3h2H", 1, 0, 0, 0, b"DFLL", 64, 32, max(codes[:-1]), 800, -150, 0, 800, 150),
        "cmap": pack(">2H2HI", 0, 1, 3, 1, 12) + cmap,
        "glyf": glyph_data,
        "head": pack(">4I2H2q4h2H3h", 0x10000, 0x10000, 0, 0x5f0f3cf5, 3, 900, 0, 0,
                     0, 0, 500, 700, 0, 6, 2, 1, 0),
        "hhea": pack(">I3hH11hH", 0x10000, 800, -150, 0, 600, 0, 100, 500, 1, 0, 0, 0, 0, 0, 0, 0, glyph_count),
        "hmtx": metrics,
        "loca": pack(f">{len(locations)}I", *locations),
        "maxp": pack(">I14H", 0x10000, glyph_count, 140, 35, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
        "name": pack(">3H", 0, len(names), 6+len(name_records)) + name_records + name_data,
        "post": pack(">IIhh5I", 0x30000, 0, -100, 50, 1, 0, 0, 0, 0),
    }
    count = len(tables)
    search = 1 << (count.bit_length()-1)
    directory = pack(">I4H", 0x10000, count, search*16, search.bit_length()-1, (count-search)*16)
    offset = 12+count*16
    payload = b""
    head = None
    for label, data in sorted(tables.items()):
        directory += pack(">4s3I", label.encode(), checksum(data), offset, len(data))
        if label == "head":
            head = offset
        payload += padded(data)
        offset += len(padded(data))
    font = bytearray(directory + payload)
    font[head+8:head+12] = pack(">I", (0xb1b0afba-checksum(font)) & 0xffffffff)
    return font


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    (root / "dist/cave-pixel.ttf").write_bytes(build())
