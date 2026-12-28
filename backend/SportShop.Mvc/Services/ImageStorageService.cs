namespace SportShop.Mvc.Services;

/// <summary>
/// Lưu ảnh sản phẩm tải lên vào thư mục ảnh tĩnh (mặc định frontend/hinh-anh-san-pham)
/// và trả về đường dẫn web dạng /hinh-anh-san-pham/ten-tep.
/// </summary>
public sealed class ImageStorageService(IWebHostEnvironment environment, IConfiguration configuration)
{
    public const long MaxBytes = 10 * 1024 * 1024;
    public const string UrlPrefix = "/hinh-anh-san-pham/";

    public string Folder
    {
        get
        {
            var configured = configuration["THU_MUC_ANH_SAN_PHAM"];
            return string.IsNullOrWhiteSpace(configured)
                ? Path.Combine(environment.WebRootPath, "hinh-anh-san-pham")
                : Path.GetFullPath(configured);
        }
    }

    /// <summary>Trả về (url, null) khi lưu thành công, hoặc (null, thông báo lỗi).</summary>
    public async Task<(string? Url, string? Error)> SaveAsync(IFormFile? file, string namePrefix, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            return (null, "Hãy chọn tệp ảnh (trường 'tep').");
        if (file.Length > MaxBytes)
            return (null, "Ảnh vượt quá 10 MB.");

        await using var input = file.OpenReadStream();
        var header = new byte[12];
        var read = await input.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
        var extension = DetectExtension(header.AsSpan(0, read));
        if (extension is null)
            return (null, "Tệp không phải ảnh JPG, PNG hoặc WEBP.");

        Directory.CreateDirectory(Folder);
        var fileName = $"{namePrefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}{extension}";
        var path = Path.Combine(Folder, fileName);
        input.Position = 0;
        await using (var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write))
            await input.CopyToAsync(output, cancellationToken);
        return (UrlPrefix + fileName, null);
    }

    /// <summary>Chỉ chấp nhận tệp đã có trong thư mục ảnh tải lên hoặc frontend/hinh-anh-san-pham, tránh trỏ ra ngoài.</summary>
    public bool IsExistingImageUrl(string url)
    {
        if (!url.StartsWith(UrlPrefix, StringComparison.Ordinal))
            return false;
        var fileName = url[UrlPrefix.Length..];
        if (fileName.Length == 0 || fileName != Path.GetFileName(fileName) || fileName.Contains(".."))
            return false;
        return File.Exists(Path.Combine(Folder, fileName))
            || File.Exists(Path.Combine(environment.WebRootPath, "hinh-anh-san-pham", fileName));
    }

    private static string? DetectExtension(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return ".jpg";
        if (header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
            return ".png";
        if (header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8))
            return ".webp";
        return null;
    }
}
