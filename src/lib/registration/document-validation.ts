export function isDocumentMetadataAllowed(
  contentType: string,
  sizeBytes: number,
  maximumBytes: number,
  allowedTypes: readonly string[],
) {
  return Number.isSafeInteger(sizeBytes)
    && sizeBytes > 0
    && sizeBytes <= maximumBytes
    && allowedTypes.includes(contentType);
}
