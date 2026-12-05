# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy solution and project files
COPY . .

# Restore dependencies
RUN dotnet restore src/Api/Api.csproj

# Publish the app
RUN dotnet publish src/Api/Api.csproj -c Release -o /app/publish

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app

# Font used to stamp the buyer's mobile number on PDF pages
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*

# Copy published output
COPY --from=build /app/publish .

# Private book PDFs (NOT public). Or mount a disk and set BookStorage__Path instead.
COPY --from=build /src/src/Api/Storage ./Storage

# Expose port (Render uses 10000 or dynamic PORT)
ENV ASPNETCORE_URLS=http://+:10000
EXPOSE 10000

# Run the app
ENTRYPOINT ["dotnet", "Api.dll"]
