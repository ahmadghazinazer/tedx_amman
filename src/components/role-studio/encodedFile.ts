export function encodedFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string' && reader.result.includes(',')
        ? resolve(reader.result.slice(reader.result.indexOf(',') + 1))
        : reject(new Error());
    reader.onerror = () => reject(new Error());
    reader.readAsDataURL(file);
  });
}
