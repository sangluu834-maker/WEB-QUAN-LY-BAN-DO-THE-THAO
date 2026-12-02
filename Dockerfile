FROM mcr.microsoft.com/dotnet/sdk:8.0
WORKDIR /app
COPY . .

RUN rm -f /app/database/quan_ly_sportshop.sqlite /app/database/quan_ly_sportshop.sqlite-wal /app/database/quan_ly_sportshop.sqlite-shm

WORKDIR /app/backend/SportShop.Mvc
RUN dotnet build -c Release

ENV ASPNETCORE_ENVIRONMENT=Development
ENV JWT_SECRET=doi-chuoi-nay-thanh-chuoi-rieng-dai-it-nhat-32-ky-tu
ENV GIOI_HAN_SO_YEU_CAU=1000

CMD ["sh", "-c", "dotnet bin/Release/net8.0/SportShop.Mvc.dll --seed-only || true; ASPNETCORE_URLS=http://0.0.0.0:${PORT:-10000} exec dotnet bin/Release/net8.0/SportShop.Mvc.dll"]
