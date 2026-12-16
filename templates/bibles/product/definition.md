# Product Bible

This source preserves the original Product field list and complete written directory tree. The separately documented [shared manifest and relationship excerpt](../offering-package-contract.md) applies to both Product and Service. [Original discussion](https://chatgpt.com/c/6b10744d-34f0-83e8-a39f-c398173fa06e) · [Bible source index](../../../docs/bibles.md)

## 1. Product identification

- Product name
- Product ID / SKU
- Brand
- Manufacturer
- Product category
- Product subcategory
- Product family
- Model and version
- Product variants
- Country of origin
- Launch date
- Lifecycle status
- Official product description

## 2. Product positioning

- Value proposition
- Unique selling points
- Problems solved
- Customer needs addressed
- Intended use
- Secondary uses
- Target customers
- Market positioning
- Competitive advantages
- Competitive disadvantages
- Comparable products
- Product differentiators

## 3. Physical identity

- Dimensions
- Weight
- Shape
- Geometry
- Proportions
- Materials
- Surface finishes
- Textures
- Color palette (HEX, RGB, Pantone)
- Transparency and reflectivity
- Physical components
- Component placement
- Buttons and controls
- Ports and connectors
- Logos and branding placement
- Labels and inscriptions
- Distinguishing physical characteristics
- Manufacturing tolerances

## 4. Technical specifications

- Functional specifications
- Performance specifications
- Capacity
- Operating requirements
- Power requirements
- Connectivity
- Compatibility
- Ingredients or material composition
- Durability
- Environmental resistance
- Certifications
- Safety specifications
- Technical limitations
- Maintenance requirements
- Expected lifespan

## 5. Features and benefits

- Primary features
- Secondary features
- Functional benefits
- Emotional benefits
- Economic benefits
- Practical benefits
- Feature-to-benefit mapping
- Supporting evidence
- Performance benchmarks
- Verified product claims

## 6. Product variants and configurations

- Available models
- Available colors
- Available sizes
- Available materials
- Available configurations
- Customization options
- Included accessories
- Optional accessories
- Compatible products
- Variant-specific specifications
- Variant-specific visual references
- Variant identification rules

## 7. Packaging and presentation

- Primary packaging
- Secondary packaging
- Packaging dimensions
- Packaging materials
- Packaging graphics
- Label placement
- Included documentation
- Package contents
- Unboxing sequence
- Retail presentation
- Shipping presentation
- Packaging variants

## 8. Product usage

- Intended usage scenarios
- User interaction
- Installation process
- Assembly process
- Operating instructions
- Product demonstrations
- Before-and-after scenarios
- Appropriate environments
- Appropriate users
- Required accessories
- Maintenance procedures
- Storage requirements
- Common misuse
- Prohibited usage
- Safety precautions

## 9. Commercial information

- Retail price
- Wholesale price
- Pricing tiers
- Regional pricing
- Currency
- Discounts and promotions
- Availability
- Distribution channels
- Purchase methods
- Shipping information
- Warranty
- Return policy
- Financing options
- After-sales support

## 10. Canonical visual references

- Primary hero image
- Front view
- Rear view
- Left-side view
- Right-side view
- Top view
- Bottom view
- Front left three-quarter view
- Front right three-quarter view
- Rear left three-quarter view
- Rear right three-quarter view
- Macro detail images
- Material reference images
- Texture reference images
- Color reference images
- Component reference images
- Scale reference images
- Technical drawings
- Exploded assembly views
- Packaging reference images
- Product-in-use references
- Environmental reference images
- Variant reference images
- 360-degree reference collection
- 3D models and CAD assets

## 11. Product photography standards

- Approved camera angles
- Preferred focal lengths
- Camera distance
- Perspective rules
- Lighting configurations
- Shadow characteristics
- Reflection characteristics
- Background preferences
- Composition rules
- Product orientation
- Depth of field
- Color accuracy requirements
- Retouching limitations
- Approved photographic styles
- Prohibited photographic styles

## 12. AI product generation rules

- Immutable physical characteristics
- Permitted visual variations
- Prohibited modifications
- Geometry preservation
- Proportion preservation
- Color preservation
- Material preservation
- Logo preservation
- Text and label preservation
- Component positioning rules
- Scale consistency
- Environmental interaction rules
- Human interaction rules
- Physical realism requirements
- Product functionality representation
- Positive master prompt
- Negative master prompt
- Reference image hierarchy
- Image conditioning requirements
- Video temporal consistency
- Product generation acceptance criteria

## 13. Marketing representation

- Approved product descriptions
- Approved terminology
- Key messaging
- Selling points
- Marketing hooks
- Calls to action
- Demonstration concepts
- Lifestyle content concepts
- Educational content concepts
- Comparison content concepts
- Product hero shots
- Advertising scenarios
- Common customer objections
- Frequently asked questions
- Customer testimonials
- Reviews and ratings
- Case studies
- Approved marketing assets
- Prohibited marketing representations

## 14. AI training and generation assets

- Curated training dataset
- Training image captions
- Dataset classifications
- Dataset quality standards
- Product trigger words
- LoRA models, where applicable
- Model checkpoints
- Training configuration
- Model compatibility
- Reference conditioning workflows
- ControlNet configurations
- ComfyUI workflows
- Image generation workflows
- Video generation workflows
- Inpainting workflows
- Validation images
- Model evaluation results
- Known generation failures

## 15. Legal, compliance and verification

- Trademark information
- Intellectual property ownership
- Image usage rights
- Product certifications
- Regulatory requirements
- Advertising restrictions
- Required disclaimers
- Approved factual claims
- Unsupported claims
- Prohibited claims
- Geographic restrictions
- Source documentation
- Information verification status
- Approval authority
- Last verification date
- Version history

## Product Bible — Directory structure

One reusable package per product family, with individual variant records.

```text
Product_Name/
│
├── 00_Product_Manifest.json
├── 01_Master_Product_Profile.md
├── 02_Product_Positioning.md
├── 03_Physical_Identity.md
├── 04_Technical_Specifications.json
├── 05_Features_and_Benefits.md
├── 06_Variants_and_Configurations/
│   ├── Variant_Register.json
│   └── Individual_Variants/
├── 07_Packaging/
├── 08_Product_Usage.md
├── 09_Commercial_Information.json
│
├── 10_Canonical_References/
│   ├── Hero_Images/
│   ├── Orthographic_Views/
│   ├── Three_Quarter_Views/
│   ├── Detail_References/
│   ├── Material_References/
│   ├── Color_References/
│   ├── Component_References/
│   ├── Scale_References/
│   ├── Packaging_References/
│   ├── Usage_References/
│   ├── Technical_Drawings/
│   └── 3D_and_CAD_Assets/
│
├── 11_Photography_Standards.md
├── 12_Product_Identity_Rules.md
│
├── 13_Marketing/
│   ├── Messaging.md
│   ├── Approved_Claims.json
│   ├── Content_Concepts.md
│   ├── Customer_Objections.md
│   ├── Testimonials/
│   └── Approved_Marketing_Assets/
│
├── 14_AI_Generation/
│   ├── Master_Positive_Prompt.md
│   ├── Master_Negative_Prompt.md
│   ├── Training_Dataset/
│   ├── Training_Captions/
│   ├── Training_Configuration.json
│   ├── LoRA_Models/
│   ├── Generation_Workflows/
│   ├── Validation_Images/
│   └── Evaluation_Results/
│
├── 15_Compliance/
│   ├── Legal_Requirements.md
│   ├── Prohibited_Claims.md
│   ├── Certifications/
│   └── Usage_Rights/
│
├── Source_Documents/
├── Approval_Register.json
└── Version_History.md
```
