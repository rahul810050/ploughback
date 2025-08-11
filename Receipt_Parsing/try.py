from google.cloud import documentai_v1 as documentai
import os

# Replace with your correct service account JSON file path
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "/home/cocane/Desktop/ploughback/Receipt_Parsing/document_ai_credentials.json"

project_id = "affable-relic-467200-r4"
location = "us"  # Or use 'us-central1' if that's where it was created

client = documentai.DocumentProcessorServiceClient()
parent = f"projects/{project_id}/locations/{location}"

# List all processors
response = client.list_processors(parent=parent)

print("Available processors:")
for processor in response.processors:
    print(f"Processor name: {processor.name}")
    print(f"Display name: {processor.display_name}")
    print("-" * 40)
